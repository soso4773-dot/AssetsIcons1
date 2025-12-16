import { GoogleGenAI } from "@google/genai";
import { UserInput, SajuResult, MonthlyLuck } from '../types';
import { SAJU_SYSTEM_INSTRUCTION } from '../constants';

const API_KEY = process.env.API_KEY || '';

const ai = new GoogleGenAI({ apiKey: API_KEY });

export const analyzeSaju = async (input: UserInput): Promise<SajuResult> => {
  if (!API_KEY) {
    throw new Error("API Key is missing. Please set process.env.API_KEY.");
  }

  // Calculate approximate age based on birth year to help the model find the correct Daewoon
  const currentYear = new Date().getFullYear();
  const age = currentYear - input.birthYear + 1; // Korean age approximation

  const prompt = `
    [엄격한 분석 요청]
    사용자 정보:
    이름: ${input.name}
    성별: ${input.gender}
    생년월일: ${input.birthYear}년 ${input.birthMonth}월 ${input.birthDay}일
    태어난 시간: ${input.birthTime || "모름 (시간 모름으로 간주하고 삼주로 분석)"}
    현재 나이(한국식 추정): ${age}세
    
    분석 요청 사항:
    1. 목표 연도: ${input.targetYear}년
    2. 분석 주제: ${input.topic}
    3. 상세도: ${input.detailLevel}
    
    [필수 수행 과제]
    1. 사용자의 생년월일을 바탕으로 **대운(10년 운)**을 계산하여 현재 어떤 대운에 있는지 명시하세요.
    2. 목표 연도의 **세운(1년 운)** 간지를 명시하세요.
    3. 사주 원국 + 대운 + 세운을 종합하여 분석하세요.
    4. 마지막에는 **개운법(운을 좋게 하는 방법)**을 반드시 포함하세요.
    5. 동일한 입력값에 대해서는 항상 같은 결과를 출력해야 합니다. 랜덤성을 배제하고 논리적으로 분석하세요.
    
    마지막에 차트 생성을 위한 월별 운세 JSON 데이터를 반드시 포함해야 합니다.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: SAJU_SYSTEM_INSTRUCTION,
        temperature: 0.0, // Set to 0 for maximum determinism (consistency)
        topK: 1, // Limit token selection to the most probable one
      },
    });

    const fullText = response.text || "";
    
    // Extract JSON from the end
    const jsonMatch = fullText.match(/```json\s*([\s\S]*?)\s*```/);
    let monthlyLuck: MonthlyLuck[] = [];
    let markdownText = fullText;

    if (jsonMatch && jsonMatch[1]) {
      try {
        monthlyLuck = JSON.parse(jsonMatch[1]);
        // Remove the JSON block from the text to display cleanly
        markdownText = fullText.replace(/```json\s*[\s\S]*?\s*```/, '').trim();
      } catch (e) {
        console.error("Failed to parse monthly luck JSON", e);
        // Fallback or empty array
      }
    }

    return {
      markdownText,
      monthlyLuck
    };

  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("운세를 분석하는 도중 천기의 흐름이 끊겼습니다. 잠시 후 다시 시도해주세요.");
  }
};
