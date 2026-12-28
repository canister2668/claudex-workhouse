/** What may follow a Korean name directly: an ending, or "bot" and "card" for a project. */
const ENDING=/^(?:을|를|이|가|은|는|의|에|로|으|와|과|도|만|폴|안|쪽|부|랑|하)/,PROJECT_ENDING=/^(?:을|를|이|가|은|는|의|에|로|으|와|과|도|만|안|쪽|랑|하|봇|카드|수정|개선|추가|최근)/;
/** Where names stand in a text. A name inside a longer one that also fits does not count. */
export function nameHits<T>(value:string,names:ReadonlyArray<{name:string;value:T}>,project=false){
  const text=value.normalize("NFC").toLowerCase(),hits:Array<{value:T;from:number;to:number}>=[];
  for(const item of names){
    const word=item.name.normalize("NFC").toLowerCase().trim();if(!word)continue;
    for(let at=text.indexOf(word);at>=0;at=text.indexOf(word,at+1)){
      const before=text[at-1]??" ",after=text.slice(at+word.length,at+word.length+4);
      if(/[\p{L}\p{N}_-]/u.test(before)||/^[a-z0-9_-]/.test(after)||/[가-힣]$/.test(word)&&/^[가-힣]/.test(after)&&!(project?PROJECT_ENDING:ENDING).test(after))continue;
      hits.push({value:item.value,from:at,to:at+word.length});
    }
  }
  return hits.filter(hit=>!hits.some(other=>other!==hit&&other.from<=hit.from&&other.to>=hit.to&&other.to-other.from>hit.to-hit.from));
}
