import {DatabaseSync,type SQLOutputValue} from "node:sqlite";

/** Direct database access for tests that prepare or inspect a file behind the
 * server's back. Uses Node's own SQLite so the suite does not depend on a
 * `sqlite3` command being installed. The options match that command's defaults:
 * foreign keys are only enforced when the SQL asks for it. */
function withDatabase<T>(file:string,use:(database:DatabaseSync)=>T):T{
  const database=new DatabaseSync(file,{enableForeignKeyConstraints:false});
  try{return use(database);}finally{database.close();}
}

/** Runs one or more statements and throws on the first that fails. */
export function sqliteExec(file:string,sql:string){
  withDatabase(file,database=>database.exec(sql));
}

/** Returns the first column of the first row of a single query. */
export function sqliteValue(file:string,sql:string):SQLOutputValue|undefined{
  return withDatabase(file,database=>{const row=database.prepare(sql).get();return row&&Object.values(row)[0];});
}
