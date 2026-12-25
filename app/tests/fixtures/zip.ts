import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

export type TestZipEntry={name:string;content:Buffer|string;mode:number};

/** Lists a folder the way `zip -ry` records it: folder entries, POSIX modes,
 * and symbolic links kept as links. */
export function folderEntries(parent:string,relative:string):TestZipEntry[]{
  const absolute=path.join(parent,relative),stat=fs.lstatSync(absolute);
  if(stat.isSymbolicLink())return[{name:relative,content:fs.readlinkSync(absolute),mode:stat.mode}];
  if(!stat.isDirectory())return[{name:relative,content:fs.readFileSync(absolute),mode:stat.mode}];
  return[{name:`${relative}/`,content:"",mode:stat.mode},...fs.readdirSync(absolute).sort().flatMap(name=>folderEntries(parent,`${relative}/${name}`))];
}

/** Writes a ZIP with POSIX modes and no name checks, so tests can build the
 * links and colliding paths the product's own writer refuses to produce. */
export function writeTestZip(output:string,entries:TestZipEntry[]){
  const body:Buffer[]=[],central:Buffer[]=[];let offset=0;
  for(const entry of entries){
    const name=Buffer.from(entry.name),content=Buffer.from(entry.content),deflated=zlib.deflateRawSync(content);
    const method=deflated.length<content.length?8:0,stored=method?deflated:content;
    // Shared by both headers: version needed, flags, method, time, date, CRC, sizes, name and extra lengths.
    const common=Buffer.alloc(26);
    common.writeUInt16LE(20,0);common.writeUInt16LE(method,4);common.writeUInt16LE(0x21,8);
    common.writeUInt32LE(zlib.crc32(content),10);common.writeUInt32LE(stored.length,14);common.writeUInt32LE(content.length,18);common.writeUInt16LE(name.length,22);
    const local=Buffer.concat([Buffer.from("PK\x03\x04","latin1"),common,name,stored]);
    const tail=Buffer.alloc(14);
    tail.writeUInt32LE((entry.mode<<16)>>>0,6);tail.writeUInt32LE(offset,10);
    central.push(Buffer.from("PK\x01\x02\x14\x03","latin1"),common,tail,name);
    body.push(local);offset+=local.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
  fs.writeFileSync(output,Buffer.concat([...body,directory,end]));
}
