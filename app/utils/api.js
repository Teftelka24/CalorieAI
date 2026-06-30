import { API_URL, API_MODEL, API_VERSION } from './constants';
import { parseClaudeJSON } from './helpers';

// Базовая функция запроса к Claude. Все остальные используют её.
// messages — массив сообщений, maxTokens — лимит ответа.
async function callClaudeAPI(messages, apiKey, maxTokens = 1024) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': API_VERSION,
    },
    body: JSON.stringify({
      model: API_MODEL,
      max_tokens: maxTokens,
      messages,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Ошибка API');
  }
  return data.content[0].text;
}

// Текстовый запрос (для рекомендаций) — просто строка-промпт
export async function askClaude(prompt, apiKey, maxTokens = 1024) {
  return callClaudeAPI([{ role: 'user', content: prompt }], apiKey, maxTokens);
}

// Анализ фото еды
export async function analyzeFood(base64Image, apiKey) {
  const messages = [{
    role: 'user',
    content: [
      {
        type: 'image',
        source: { type: 'base64', media_type: 'image/jpeg', data: base64Image },
      },
      {
        type: 'text',
        text: `Ты диетолог. Проанализируй еду на фото и верни ТОЛЬКО валидный JSON без markdown и пояснений:
{
  "name": "название блюда на русском",
  "portion_g": 300,
  "calories": 450,
  "protein_g": 25,
  "fat_g": 15,
  "carbs_g": 40,
  "amino_acids": {
    "valine": 1.2, "leucine": 1.8, "isoleucine": 1.0,
    "lysine": 1.9, "methionine": 0.5, "threonine": 1.1,
    "tryptophan": 0.3, "phenylalanine": 1.2, "histidine": 0.7
  },
  "confidence": "high"
}
Все аминокислоты в граммах. Если несколько блюд — суммируй всё вместе.`,
      },
    ],
  }];

  const text = await callClaudeAPI(messages, apiKey, 1024);
  return parseClaudeJSON(text);
}

// Получить 3 варианта блюда (данные на 100г)
export async function getFoodVariants(foodName, apiKey) {
  const prompt = `3 варианта блюда "${foodName}". Только JSON массив, данные на 100г, короткие названия без "Вариант 1:":
[{"name":"...","calories":0,"protein_g":0,"fat_g":0,"carbs_g":0,"amino_acids":{"valine":0,"leucine":0,"isoleucine":0,"lysine":0,"methionine":0,"threonine":0,"tryptophan":0,"phenylalanine":0,"histidine":0}}]`;

  const text = await callClaudeAPI([{ role: 'user', content: prompt }], apiKey, 800);
  return parseClaudeJSON(text);
}

// Рассчитать КБЖУ для произвольного названия блюда (свой вариант)
export async function analyzeCustomFood(foodName, portionG, apiKey) {
  const prompt = `Рассчитай КБЖУ и аминокислоты для блюда: "${foodName}", вес порции ${portionG}г.
Верни ТОЛЬКО JSON без markdown:
{"name":"${foodName}","portion_g":${portionG},"calories":0,"protein_g":0,"fat_g":0,"carbs_g":0,"amino_acids":{"valine":0,"leucine":0,"isoleucine":0,"lysine":0,"methionine":0,"threonine":0,"tryptophan":0,"phenylalanine":0,"histidine":0},"confidence":"medium"}`;

  const text = await callClaudeAPI([{ role: 'user', content: prompt }], apiKey, 800);
  return parseClaudeJSON(text);
}