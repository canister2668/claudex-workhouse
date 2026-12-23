import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {afterEach,expect,it} from "vitest";
import {buildHtmlRunDocument,htmlRunCsp} from "../../src/server/html-preview-run";

const roots:string[]=[];afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
function site(files:Record<string,string>){const root=fs.mkdtempSync(path.join(os.tmpdir(),"html-run-"));roots.push(root);for(const [name,value] of Object.entries(files)){const target=path.join(root,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,value);}return root;}
const webp="RIFF0000WEBP",data=`data:image/webp;base64,${Buffer.from(webp).toString("base64")}`;

it("contains the page: opaque origin, no network, no same-origin escape",()=>{
  for(const external of [false,true]){const csp=htmlRunCsp(external);expect(csp).toMatch(/^sandbox allow-scripts allow-forms;/);expect(csp).not.toMatch(/allow-(same-origin|top-navigation|popups)/);expect(csp).toContain("connect-src 'none'");expect(csp).toContain("frame-ancestors 'self'");expect(csp.includes("https:")).toBe(external);}
});
it("keeps scripts and embeds stylesheets, scripts, static images and run-time folders",()=>{
  const root=site({"m/img/a.webp":webp,"m/img/face_b.webp":webp,"m/other/c.webp":webp,"m/a.css":"body{background:url('img/a.webp')}","m/app.js":"const f=n=>`img/face_${n}.webp`;"});
  const html=buildHtmlRunDocument(root,path.join(root,"m/x.html"),`<!doctype html><html><link rel="stylesheet" href="a.css"><img src="img/a.webp"><script defer src="./app.js"></script><script>let a='</b>'</script></html>`);
  expect(html.startsWith("<!doctype html><script>")).toBe(true);
  expect(html).toContain(`<img src="${data}">`);expect(html).toContain('<script defer src="data:text/javascript');expect(html).toContain("let a='</b>'");
  const css=/href="data:text\/css;charset=utf-8;base64,([^"]+)"/.exec(html)![1]!;expect(Buffer.from(css,"base64").toString()).toContain(`url(${data})`);
  expect(html).toContain(`"img/face_b.webp":"${data}"`);expect(html).not.toContain("other/c.webp");
});
it("never embeds files outside the workspace, links or disguised files",()=>{
  const root=site({"ws/img/fake.webp":"secret","secret.webp":webp,"ws/.env":"TOKEN=1"});fs.symlinkSync(path.join(root,"secret.webp"),path.join(root,"ws/img/link.webp"));
  const html=buildHtmlRunDocument(path.join(root,"ws"),path.join(root,"ws/x.html"),"<img src='img/fake.webp'><img src='img/link.webp'><img src='../secret.webp'><script src='.env'></script><script>x=`img/${1}`;y=`../${2}`</script>");
  expect(html).not.toContain("data:image/webp");expect(html).not.toContain("data:text/javascript");expect(html).toContain("})({});");
});
