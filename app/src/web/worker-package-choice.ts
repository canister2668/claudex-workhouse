export type WorkerPackage={platform:"windows"|"linux";architecture:"x64"|"arm64"};
const PREFERENCE:WorkerPackage[]=[{platform:"windows",architecture:"x64"},{platform:"linux",architecture:"x64"},{platform:"linux",architecture:"arm64"}];

// null means the server could not say which packages exist, so nothing is ruled out.
export function hasWorkerPackage(packages:readonly WorkerPackage[]|null,platform:string,architecture?:string){
  return packages===null||packages.some(item=>item.platform===platform&&(!architecture||item.architecture===architecture));
}
export function defaultWorkerPackage(packages:readonly WorkerPackage[]|null):WorkerPackage{
  return PREFERENCE.find(item=>hasWorkerPackage(packages,item.platform,item.architecture))??PREFERENCE[0]!;
}
