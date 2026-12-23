// The text that opens a moved session. The browser imports this file too, so it
// stays free of Node modules.
export const EARLIER_OPEN="[CLAUDEX EARLIER CONVERSATION";
export const EARLIER_CLOSE="[END CLAUDEX EARLIER CONVERSATION]";
export const REQUEST_MARKER="[CURRENT USER REQUEST]\n";

const WRAPPED=/^\[CLAUDEX (?:WORKSPACE INSTRUCTION|CHARACTER CONFIGURATION)/;
/** Drops the folder instructions and character text that Workhouse put before a request. */
export function writtenRequest(content:string){
  if(!WRAPPED.test(content))return visibleMovedRequest(content);
  const head=Math.max(0,...["[END CLAUDEX WORKSPACE INSTRUCTIONS]","[END CHARACTER DIRECTIVE]",EARLIER_CLOSE].map(end=>content.indexOf(end)));
  const request=content.indexOf(REQUEST_MARKER,head);
  return request<0?content:content.slice(request+REQUEST_MARKER.length);
}

/** The provider's own history holds the whole opening; the screen shows only what the user wrote. */
export function visibleMovedRequest(content:string){
  const end=content.indexOf(EARLIER_CLOSE);
  if(end<0||!content.includes(EARLIER_OPEN))return content;
  const request=content.indexOf(REQUEST_MARKER,end);
  return request<0?content:content.slice(request+REQUEST_MARKER.length);
}
