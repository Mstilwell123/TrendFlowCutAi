export type GrokConfig = {
  url: string;
  key: string;
  model: string;
  provider: "Grok Bot";
};

export function grokConfig(): GrokConfig | null {
  const key = process.env.GROK_BOT_API_KEY || process.env.XAI_API_KEY;
  if (!key) return null;
  return {
    url:
      process.env.GROK_BOT_API_URL ||
      "https://api.x.ai/v1/chat/completions",
    key,
    model: process.env.GROK_BOT_MODEL || process.env.XAI_MODEL || "grok-4-1-fast-non-reasoning",
    provider: "Grok Bot",
  };
}

export async function grokJson<T>(
  system: string,
  user: string,
): Promise<T> {
  const grok = grokConfig();
  if (!grok) throw new Error("Grok Bot key is not set");

  const response = await fetch(grok.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${grok.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: grok.model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`Grok Bot request failed: ${response.status}`);
  }
  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = payload.choices?.[0]?.message?.content || "{}";
  return JSON.parse(content) as T;
}

export async function grokVisionJson<T>(
  system: string,
  prompt: string,
  imageBase64: string,
): Promise<T> {
  const grok = grokConfig();
  if (!grok) throw new Error("Grok Bot key is not set");

  const response = await fetch(grok.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${grok.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: grok.model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "image_url",
              image_url: { url: `data:image/jpeg;base64,${imageBase64}` },
            },
          ],
        },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`Grok Bot vision request failed: ${response.status}`);
  }
  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = payload.choices?.[0]?.message?.content || "{}";
  return JSON.parse(content) as T;
}
