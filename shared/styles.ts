// Styles for images: one click adds one sentence to the prompt that is sent.
// The library keeps the user's own words and the style apart, so both can be reused.

export interface Style {
  id: string
  name: string
  sentence: string
}

export const STYLES: Style[] = [
  { id: 'photo', name: 'Natural photo', sentence: 'Candid photograph in soft natural daylight, 35mm lens at eye level, true-to-life colours, realistic texture, lightly edited.' },
  { id: 'product', name: 'Product', sentence: 'Clean product photograph: the object centred on a simple softly lit surface, plain background, crisp detail, gentle shadows.' },
  { id: 'riso', name: 'Riso print', sentence: 'Two-colour risograph print with visible grain, slightly offset layers, flat shapes and bold contrast on uncoated paper.' },
  { id: 'paper', name: 'Paper cut', sentence: 'Layered paper-cut illustration, clean cut edges, soft shadows between the sheets, a small number of strong colours.' },
  { id: 'clay', name: 'Clay', sentence: 'Handmade clay stop-motion look, soft rounded shapes, visible fingerprints, studio lighting, shallow depth of field.' },
]

export const styleById = (id: string | null | undefined) => STYLES.find((s) => s.id === id)
