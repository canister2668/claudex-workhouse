// Shared with the browser, so this file stays free of Node modules.

/** Workhouse keeps its own folders for a workspace here; see work-folders.ts. */
export const WORK_CONTAINER=".workhouse";

const PACKAGE=/\.(?:apk|aab|apks|xapk|ipa|exe|msi|dmg|deb|rpm|appimage|zip|7z|rar|tar|tgz|tbz2|txz|gz|bz2|xz|zst|iso)$/i;
const BACKUP=/(?:\.(?:bak|orig|old|backup)|~)$/i;
const LOG=/\.log(?:\.\d+)?$/i;
const BACKUP_FOLDER=/(?:^|\/)(?:backups?|bak)\//i;

export type LeftoverKind="package"|"backup"|"log";
/** What a file name says about it. A folder name alone never decides that a file is not code. */
export function leftoverKind(file:string):LeftoverKind|null{
  return PACKAGE.test(file)?"package":BACKUP.test(file)?"backup":LOG.test(file)?"log":null;
}
/** Outside Git nothing tells old files from code, so a backup folder counts as well. */
export const leftoverInPlainFolder=(file:string)=>leftoverKind(file)??(BACKUP_FOLDER.test(file)?"backup" as const:null);
export const isCodeChange=(file:string)=>file!==WORK_CONTAINER&&!file.startsWith(`${WORK_CONTAINER}/`)&&!leftoverKind(file);
