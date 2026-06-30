const ANTHROPIC_API_URL = 'https://api.proxyapi.ru/anthropic/v1/messages';

export async function analyzeFood(base64Image, apiKey) {
  const response = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: 'image/jpeg',
                data: base64Image,
              },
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
    "valine": 1.2,
    "leucine": 1.8,
    "isoleucine": 1.0,
    "lysine": 1.9,
    "methionine": 0.5,
    "threonine": 1.1,
    "tryptophan": 0.3,
    "phenylalanine": 1.2,
    "histidine": 0.7
  },
  "confidence": "high"
}
Все аминокислоты в граммах. Если несколько блюд — суммируй всё вместе.`,
            },
          ],
        },
      ],
    }),
  });

  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(data.error?.message || 'Ошибка API');
  }

  const text = data.content[0].text;
  return JSON.parse(text.replace(/```json|```/g, '').trim());
}

export const AMINO_NAMES_RU = {
  valine: 'Валин',
  leucine: 'Лейцин',
  isoleucine: 'Изолейцин',
  lysine: 'Лизин',
  methionine: 'Метионин',
  threonine: 'Треонин',
  tryptophan: 'Триптофан',
  phenylalanine: 'Фенилаланин',
  histidine: 'Гистидин',
};

export async function getFoodVariants(foodName, apiKey) {
  const response = await fetch('https://api.proxyapi.ru/anthropic/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 800,
      messages: [{
        role: 'user',
        content: `3 варианта блюда "${foodName}". Только JSON массив, данные на 100г, короткие названия без "Вариант 1:":
[{"name":"...","calories":0,"protein_g":0,"fat_g":0,"carbs_g":0,"amino_acids":{"valine":0,"leucine":0,"isoleucine":0,"lysine":0,"methionine":0,"threonine":0,"tryptophan":0,"phenylalanine":0,"histidine":0}}]`
      }],
    }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || 'Ошибка API');

  const text = data.content[0].text;
  console.log('Raw variants response:', text);

  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error('JSON массив не найден в ответе');

  return JSON.parse(match[0]);
}

export async function analyzeCustomFood(foodName, portionG, apiKey) {
  const response = await fetch('https://api.proxyapi.ru/anthropic/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 800,
      messages: [{
        role: 'user',
        content: `Рассчитай КБЖУ и аминокислоты для блюда: "${foodName}", вес порции ${portionG}г.
Верни ТОЛЬКО JSON без markdown:
{"name":"${foodName}","portion_g":${portionG},"calories":0,"protein_g":0,"fat_g":0,"carbs_g":0,"amino_acids":{"valine":0,"leucine":0,"isoleucine":0,"lysine":0,"methionine":0,"threonine":0,"tryptophan":0,"phenylalanine":0,"histidine":0},"confidence":"medium"}`
      }],
    }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || 'Ошибка API');
  const text = data.content[0].text;
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('JSON не найден в ответе');
  return JSON.parse(match[0]);
}