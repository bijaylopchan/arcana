import OpenAI from "openai";
import { HttpError } from "../errors.js";
import { buildMessages, validateAiOutput, type AiInterpretation, type ReadingCard } from "./prompt.js";

/**
 * Asks OpenAI to interpret a finished draw. It only ever receives the question,
 * the spread and the cards. It cannot change them: it has no access to the database.
 */
export async function interpretWithAI(
  question: string,
  spreadName: string,
  reversalsEnabled: boolean,
  cards: ReadingCard[],
): Promise<{ result: AiInterpretation; model: string }> {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey || !model) {
    throw new HttpError(503, "AI interpretation is not set up yet (missing OPENAI_API_KEY or OPENAI_MODEL)");
  }

  const client = new OpenAI({ apiKey, timeout: 90_000, maxRetries: 1 });
  const { system, user } = buildMessages(question, spreadName, reversalsEnabled, cards);

  let lastError = "unknown error";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const completion = await client.chat.completions.create({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
    });
    const text = completion.choices[0]?.message?.content ?? "";
    try {
      return { result: validateAiOutput(text, cards), model };
    } catch (e) {
      lastError = (e as Error).message;
    }
  }
  throw new HttpError(502, `The AI response did not pass our checks (${lastError}). Please try again.`);
}