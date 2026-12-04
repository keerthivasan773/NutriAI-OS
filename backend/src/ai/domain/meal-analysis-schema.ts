import { Type, type Schema } from '@google/genai';

export const MEAL_ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    mealName: {
      type: Type.STRING,
      description: 'Concise overall dish or meal title based strictly on visible foods.',
    },
    mealType: {
      type: Type.STRING,
      enum: ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'],
      description: 'Inferred meal slot from dish characteristics.',
    },
    foods: {
      type: Type.ARRAY,
      minItems: '1',
      maxItems: '20',
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: 'Specific food component name (never invent unseen ingredients).',
          },
          estimatedQuantity: {
            type: Type.NUMBER,
            description: 'Conservative estimated edible quantity.',
          },
          unit: {
            type: Type.STRING,
            description: 'Standard unit such as g, ml, cup, piece, bowl, tbsp.',
          },
          calories: {
            type: Type.NUMBER,
            description: 'Calories in kcal consistent with 4*protein + 4*carbs + 9*fat.',
          },
          protein: {
            type: Type.NUMBER,
            description: 'Protein grams for estimatedQuantity.',
          },
          carbs: {
            type: Type.NUMBER,
            description: 'Carbohydrate grams for estimatedQuantity.',
          },
          fat: {
            type: Type.NUMBER,
            description: 'Fat grams for estimatedQuantity.',
          },
          confidence: {
            type: Type.NUMBER,
            description: 'Visual certainty between 0.0 and 1.0.',
          },
        },
        required: [
          'name',
          'estimatedQuantity',
          'unit',
          'calories',
          'protein',
          'carbs',
          'fat',
          'confidence',
        ],
      },
    },
    totalCalories: { type: Type.NUMBER },
    totalProtein: { type: Type.NUMBER },
    totalCarbs: { type: Type.NUMBER },
    totalFat: { type: Type.NUMBER },
    confidence: { type: Type.NUMBER },
    assumptions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Brief portion or preparation assumptions (e.g. cooking oil, dressing).',
    },
    notes: { type: Type.STRING },
  },
  required: [
    'mealName',
    'mealType',
    'foods',
    'totalCalories',
    'totalProtein',
    'totalCarbs',
    'totalFat',
    'confidence',
  ],
};
