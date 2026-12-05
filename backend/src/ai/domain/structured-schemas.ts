import { Type, type Schema } from '@google/genai';

export const COACH_CHAT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description:
        'Supportive, concise, evidence-grounded coaching reply citing only facts from user context.',
    },
    actionItems: {
      type: Type.ARRAY,
      maxItems: '4',
      items: { type: Type.STRING },
      description: 'Up to 4 actionable next steps grounded in user logs.',
    },
    suggestedFollowUps: {
      type: Type.ARRAY,
      maxItems: '3',
      items: { type: Type.STRING },
      description:
        'Up to 3 concise follow-up questions the user might tap next.',
    },
  },
  required: ['reply'],
};

export const WORKOUT_COACH_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description:
        'Concise workout session title aligned with requested style and duration.',
    },
    summary: {
      type: Type.STRING,
      description:
        'Brief coaching rationale referencing training context and recovery constraints.',
    },
    exercises: {
      type: Type.ARRAY,
      minItems: '1',
      maxItems: '10',
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'Clear exercise name.' },
          recommendedSets: {
            type: Type.INTEGER,
            description: 'Target working sets between 1 and 12.',
          },
          recommendedReps: {
            type: Type.STRING,
            description: 'Target rep range or duration such as 8-12 or 30s.',
          },
          targetRpe: {
            type: Type.NUMBER,
            description:
              'Rate of perceived exertion target between 5.0 and 9.5.',
          },
          restSeconds: {
            type: Type.INTEGER,
            description: 'Rest period between sets in seconds (30..300).',
          },
          reasoning: {
            type: Type.STRING,
            description: 'Short explanation of selection or load adjustment.',
          },
        },
        required: ['name', 'recommendedSets', 'recommendedReps', 'restSeconds'],
      },
    },
    progressionNotes: {
      type: Type.ARRAY,
      maxItems: '5',
      items: { type: Type.STRING },
    },
  },
  required: ['title', 'summary', 'exercises'],
};

export const WORKOUT_ASSIST_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    headline: {
      type: Type.STRING,
      description: 'Short summary headline of the workout adjustment or swap.',
    },
    guidance: {
      type: Type.STRING,
      description:
        'Safe, non-diagnostic coaching guidance respecting pain areas and fatigue.',
    },
    recommendedSwap: {
      type: Type.STRING,
      description:
        'Exact exercise name chosen from safeCatalogOptions when available.',
    },
    adjustedSets: {
      type: Type.INTEGER,
      description: 'Adjusted working sets between 1 and 8.',
    },
    adjustedRepRange: {
      type: Type.STRING,
      description: 'Adjusted rep range string such as 8-12.',
    },
    restSeconds: {
      type: Type.INTEGER,
      description: 'Rest period between sets in seconds (30..300).',
    },
    formCues: {
      type: Type.ARRAY,
      maxItems: '4',
      items: { type: Type.STRING },
    },
  },
  required: [
    'headline',
    'guidance',
    'recommendedSwap',
    'adjustedSets',
    'adjustedRepRange',
    'restSeconds',
  ],
};

export const VOICE_PARSE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    foods: {
      type: Type.ARRAY,
      minItems: '1',
      maxItems: '20',
      items: {
        type: Type.OBJECT,
        properties: {
          catalogItemId: {
            type: Type.STRING,
            description:
              'Matching catalog item id from context if confident, otherwise empty string.',
          },
          name: { type: Type.STRING, description: 'Clear food name.' },
          quantity: {
            type: Type.NUMBER,
            description: 'Parsed quantity (> 0).',
          },
          unit: {
            type: Type.STRING,
            description: 'Serving unit such as g, ml, piece, cup, bowl.',
          },
          estimatedGrams: {
            type: Type.NUMBER,
            description: 'Estimated weight in grams.',
          },
          calories: {
            type: Type.NUMBER,
            description: 'Total calories for the quantity.',
          },
          protein: { type: Type.NUMBER, description: 'Protein grams.' },
          carbs: { type: Type.NUMBER, description: 'Carbohydrate grams.' },
          fat: { type: Type.NUMBER, description: 'Fat grams.' },
          confidence: {
            type: Type.NUMBER,
            description: 'Confidence from 0 to 1.',
          },
        },
        required: [
          'name',
          'quantity',
          'unit',
          'calories',
          'protein',
          'carbs',
          'fat',
        ],
      },
    },
  },
  required: ['foods'],
};
