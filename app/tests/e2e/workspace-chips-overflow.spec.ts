import {expect,test,type Page} from "@playwright/test";

type Row={project:string;status?:string;fresh?:boolean};
const names:Record<string,string>={alpha:"Project A",house:"Claudex Workhouse",gamma:"Project C",delta:"Project D",beta:"Project B",long:"아주 길어서 한 줄에 다 들어가지 않는 작업공간 이름 시험용"};

async function open(page:Page,rows:Row[],{theme="dark",prefs={}}:{theme?:string;prefs?:object}={}){
  const start=Date.now()-3_600_000,since=start-60_000;
  await page.addInitScript(({since,theme,prefs})=>{
    localStorage.setItem("claudex-ui-locale","ko");
    localStorage.setItem("deck-session-panel","open");
    localStorage.setItem("deck-theme",theme);
    if(!localStorage.getItem("deck-session-groups-v1"))localStorage.setItem("deck-session-groups-v1",JSON.stringify({mode:"turn",layout:2,favorites:[],since,seen:{},workspace:"all",collapsed:[],pinnedWorkspaces:[],...prefs}));
    class SilentEventSource{onerror:null|(()=>void)=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  },{since,theme,prefs});
  const tasks=rows.map((row,index)=>{
    const at=new Date((row.fresh||row.status==="running"?start:since-60_000)-index*1000).toISOString();
    return {id:`claude:${index}`,provider:"claude",nativeId:String(index),threadId:`thread-${index}`,projectId:row.project,title:`${row.project} 작업 ${index}`,prompt:"fixture",status:row.status??"completed",createdAt:at,updatedAt:at,result:"done",error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:row.project,metadata:{}};
  });
  const ids=[...new Set(rows.map(row=>row.project))],label=(id:string)=>names[id]??id,now=new Date().toISOString();
  await page.route("**/api/**",route=>{
    const url=new URL(route.request().url()),path=url.pathname,json=(value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
    if(path==="/api/tasks"){const provider=url.searchParams.get("provider");return json({tasks:tasks.filter(task=>!provider||task.provider===provider),partial:false,warnings:[]});}
    if(path==="/api/projects")return json({projects:ids.map(id=>({id,name:label(id),enabled:true}))});
    if(path==="/api/workspaces")return json({workspaces:ids.map(id=>({id,projectId:id,hostId:"local",displayName:label(id),canonicalPath:`/srv/${id}`}))});
    if(path==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:[{provider:"claude",state:"connected",checkedAt:now}],attempts:[]});
    if(path==="/api/provider-connections/attempts")return json({attempts:[]});
    if(path==="/api/emotion")return json({state:{emotion:"neutral",outfit:"normal"},codexState:{emotion:"neutral",outfit:"Gpt-Sol"},outfitsByProvider:{},assets:{},mode:"catch"});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/conversation-documents")return json({documents:[]});
    if(path==="/api/quota-reservations")return json({reservations:[]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(path.startsWith("/api/providers/"))return json({permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(path.startsWith("/api/system-settings/"))return json(path.endsWith("ui-locale")?{locale:"ko"}:{settings:null});
    if(path==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(path==="/api/push")return json({preferences:{},publicKey:""});
    if(path==="/api/setup")return json({required:false});
    if(path==="/api/user-input")return json({requests:[]});
    if(path==="/api/approvals")return json({approvals:[]});
    return json({});
  });
  await page.goto("/",{waitUntil:"domcontentloaded"});
  // The first load of a cold bundle can be slow; everything after it is not.
  await expect(page.getByText(/ 작업 0$/).locator("visible=true").first()).toBeVisible({timeout:20_000});
}
const bar=(page:Page)=>page.locator(".workspace-chips");
const more=(page:Page)=>page.locator(".workspace-more");
const menu=(page:Page)=>page.locator(".workspace-more-menu");
const shown=(page:Page)=>bar(page).locator("[data-chip]:not(.overflowed)");
const active=(page:Page)=>bar(page).locator(".workspace-chip.active");
const width=(page:Page,px:number)=>page.locator(".shell").evaluate((node,px)=>(node as HTMLElement).style.setProperty("--session-panel-width",`${px}px`),px);
// Everything visible lies inside the panel, in one line, without overlapping.
async function expectNoneClipped(page:Page){
  await expect.poll(()=>bar(page).evaluate(row=>{
    const box=row.getBoundingClientRect(),items=[...row.querySelectorAll<HTMLElement>(":scope>.workspace-chip:not(.overflowed),:scope>.workspace-more:not(.overflowed)")].map(node=>node.getBoundingClientRect());
    return items.every((item,index)=>item.left>=box.left&&item.right<=box.right+.5&&(!index||item.left>=items[index-1]!.right));
  })).toBe(true);
}
async function shot(page:Page,name:string){if(process.env.CHIP_SHOTS)await page.screenshot({path:`${process.env.CHIP_SHOTS}/${name}.png`});}
const five:Row[]=[{project:"alpha",status:"running"},{project:"house",status:"running"},{project:"gamma",fresh:true},{project:"delta"},{project:"beta",status:"running"},{project:"beta",fresh:true},{project:"beta",fresh:true}];

test("hidden workspaces stay reachable behind +N",async({page},info)=>{
  const project=info.project.name;
  await open(page,five);
  if(project.startsWith("mobile")){
    // Phones have no sidebar: the full session list with its own filter is the list.
    await expect(page.locator(".app-topbar")).toBeVisible();
    await page.getByRole("navigation",{name:"주요 화면"}).getByRole("button",{name:/세션/}).click();
    await expect(page.getByText("beta 작업 6",{exact:true}).locator("visible=true").first()).toBeVisible();
    await expect(bar(page)).toHaveCount(0);
    await shot(page,`${project}-sessions`);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    return;
  }
  await expect(more(page)).toBeVisible();
  await expectNoneClipped(page);
  const hidden=5-await shown(page).count();
  expect(hidden).toBeGreaterThan(0);
  await expect(more(page)).toHaveText(`+${hidden}`);
  await expect(more(page)).toHaveClass(/fresh/);
  await expect(more(page)).toHaveAttribute("aria-label",`숨은 작업공간 ${hidden}개, 새 결과 있음`);
  await shot(page,`${project}-closed`);
  await more(page).click();
  const items=menu(page).getByRole("menuitem");
  await expect(items).toHaveCount(hidden);
  const beta=items.filter({hasText:"Project B"});
  await expect(beta.locator(".workspace-chip-run")).toBeVisible();
  await expect(beta.locator(".panel-group-unread")).toHaveText("2");
  await shot(page,`${project}-open`);
  await beta.click();
  await expect(menu(page)).toHaveCount(0);
  await expect(active(page)).toContainText("Project B");
  await expect(active(page)).toBeVisible();
  await expectNoneClipped(page);
  await expect(page.locator(".session-panel-row")).toHaveCount(3);
  await shot(page,`${project}-chosen`);
  // Another chip can be chosen, and tapping elsewhere closes the menu.
  await more(page).click();
  await expect(menu(page)).toBeVisible();
  await page.locator(".session-panel-search input").click();
  await expect(menu(page)).toHaveCount(0);
});

test("keyboard opens, walks, closes and chooses",async({page},info)=>{
  test.skip(info.project.name.startsWith("mobile"),"no sidebar on phones");
  await open(page,five);
  await expect(more(page)).toBeVisible();
  const all=bar(page).getByRole("button",{name:"전체",exact:true});
  await all.focus();
  await page.keyboard.press("End");
  await expect(more(page)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(all).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  const items=menu(page).getByRole("menuitem");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(items.nth(1)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(more(page)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(menu(page)).toHaveCount(0);
  await more(page).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("End");
  const name=await items.last().getAttribute("title");
  await page.keyboard.press("Enter");
  await expect(active(page).locator(".workspace-chip-main")).toBeFocused();
  await expect(active(page)).toContainText(name!);
});

test("recalculates for the panel width, two-digit counts and long names",async({page},info)=>{
  test.skip(info.project.name.startsWith("mobile"),"no sidebar on phones");
  const many:Row[]=[{project:"alpha"},{project:"long",fresh:true,status:"completed"},...Array.from({length:12},(_,index)=>({project:`작업공간 ${index+1}`}))];
  await open(page,many,{theme:"light",prefs:{workspace:"long"}});
  await expect(more(page)).toBeVisible();
  await expect(active(page).locator(".workspace-chip-main")).toHaveAttribute("title",names.long!);
  const name=active(page).locator(".workspace-chip-name");
  expect(await name.evaluate(node=>node.scrollWidth>node.clientWidth)).toBe(true);
  let last=0;
  for(const px of [230,260,332,420,560,700]){
    await width(page,px);
    await expectNoneClipped(page);
    const count=await shown(page).count();
    expect(count).toBeGreaterThanOrEqual(last);last=count;
    await expect(more(page)).toHaveText(`+${14-count}`);
    await expect(active(page)).toBeVisible();
    // The button sits at the right edge of the row.
    expect(await bar(page).evaluate(row=>Math.round(row.getBoundingClientRect().right-parseFloat(getComputedStyle(row).paddingRight)-row.querySelector(".workspace-more")!.getBoundingClientRect().right))).toBe(0);
    if(px===230||px===332){await more(page).click();await shot(page,`${info.project.name}-long-${px}`);await page.keyboard.press("Escape");}
  }
  expect(last).toBeGreaterThan(4);
});

test("no +N when everything fits",async({page},info)=>{
  test.skip(info.project.name.startsWith("mobile"),"no sidebar on phones");
  await open(page,[{project:"alpha"},{project:"beta"}]);
  await expect(shown(page)).toHaveCount(2);
  await expect(more(page)).toBeHidden();
});
