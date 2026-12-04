import { describe, expect, it } from "vitest";
import { roleplayTransition as serverTransition } from "../../src/server/collaboration/roleplay";
import { roleplayActiveAtRound, roleplayTransition } from "../../src/web/roleplay";

describe("conversation roleplay state",()=>{
  it("recognizes direct stop and resume requests without matching ordinary discussion",()=>{
    expect(roleplayTransition("RP중지. 이제 디버깅하자")).toBe("stop");
    expect(roleplayTransition("Rp정지. 이제 평범하게 말하자")).toBe("stop");
    expect(roleplayTransition("이 톤 그만해")).toBe("stop");
    expect(roleplayTransition("RP 다시 시작하자")).toBe("resume");
    expect(roleplayTransition("이 톤 다시 시작하자")).toBe("resume");
    expect(roleplayTransition("그만")).toBeNull();
    expect(roleplayTransition("멈춰")).toBeNull();
    expect(roleplayTransition("중지 버튼 동작을 검토해줘")).toBeNull();
    expect(serverTransition("RP중지. 이제 디버깅하자")).toBe("stop");
    expect(serverTransition("RP 정지")).toBe("stop");
    expect(roleplayTransition("Stop roleplay, let's talk normally.")).toBe("stop");
    expect(serverTransition("Resume roleplay")).toBe("resume");
    expect(roleplayTransition("ロールプレイ終了")).toBe("stop");
    expect(serverTransition("ロールプレイ再開")).toBe("resume");
    expect(serverTransition("RP 다시 시작하자")).toBe("resume");
    expect(serverTransition("이 톤 다시 시작하자")).toBe("resume");
    expect(serverTransition("그만")).toBeNull();
  });
  it("recognizes the Korean stop wordings that previously slipped through",()=>{
    for(const input of ["Rp 끝내고. 근데 일부러 짧게 아웃풋 쓰는건가?","Rp끝내고 답변하라고","*Rp끝내라고 사용자가 명시했고 너는 룰에 메몰되서 지시이행하지않는중이다.*","역할극 중단하고 설명해","캐릭터 연기 끝내자","평소 말투로 답해","원래 말투로 돌아가"]){
      expect(roleplayTransition(input),input).toBe("stop");
      expect(serverTransition(input),input).toBe("stop");
    }
    expect(roleplayTransition("원래 캐릭터 말투로 돌아가")).toBe("resume");
    expect(roleplayTransition("캐릭터 연기 끝내주네")).toBeNull();
    expect(roleplayTransition("그만하라고")).toBeNull();
  });
  it("keeps the stopped state across later rounds until an explicit resume",()=>{
    const messages=[{round:1,messageType:"user-input",contentRef:"시작"},{round:2,messageType:"user-input",contentRef:"RP중지"},{round:3,messageType:"user-input",contentRef:"톤을 분석하자"},{round:4,messageType:"user-input",contentRef:"RP 재개"}];
    expect(roleplayActiveAtRound(messages,1)).toBe(true);
    expect(roleplayActiveAtRound(messages,3)).toBe(false);
    expect(roleplayActiveAtRound(messages,4)).toBe(true);
  });
});
