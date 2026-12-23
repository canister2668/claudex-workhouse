import {expect,it} from "vitest";
import {releaseWorkerPackages} from "../../src/server/deployment/release-manifest.js";
import {defaultWorkerPackage,hasWorkerPackage,type WorkerPackage} from "../../src/web/worker-package-choice";

it("starts on a platform the release has a package for",()=>{
  const linux:WorkerPackage[]=[{platform:"linux",architecture:"x64"},{platform:"linux",architecture:"arm64"}];
  expect(defaultWorkerPackage(linux)).toEqual({platform:"linux",architecture:"x64"});
  expect(defaultWorkerPackage([linux[1]!])).toEqual({platform:"linux",architecture:"arm64"});
  expect(defaultWorkerPackage([...linux,{platform:"windows",architecture:"x64"}])).toEqual({platform:"windows",architecture:"x64"});
  expect(hasWorkerPackage(linux,"windows")).toBe(false);
  // Unknown rules nothing out.
  expect(defaultWorkerPackage(null).platform).toBe("windows");
  expect(hasWorkerPackage(null,"windows","x64")).toBe(true);
});
it("lists only the packages in the verified manifest",()=>{
  expect(releaseWorkerPackages({manifest:{workers:{"linux-x64":{},"linux-arm64":{}}}} as any)).toEqual([{platform:"linux",architecture:"x64"},{platform:"linux",architecture:"arm64"}]);
});
