'use client';

import { useState, KeyboardEventHandler } from 'react';

export interface UseIngredientsReturn {
  items: string[];
  setItems: (items: string[]) => void;
  text: string;
  setText: (text: string) => void;
  add: (raw: string) => void;
  remove: (item: string) => void;
  onKey: KeyboardEventHandler<HTMLInputElement>;
}

export function useIngredients(initial: string[] = []): UseIngredientsReturn {
  const [items, setItems] = useState<string[]>(initial);
  const [text, setText] = useState('');

  const add = (raw: string) => {
    const t = raw.trim().toLowerCase();
    if (!t || items.includes(t)) {
      setText('');
      return;
    }
    setItems([...items, t]);
    setText('');
  };

  const remove = (x: string) => setItems(items.filter((i) => i !== x));

  const onKey: KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(text.replace(/,$/, ''));
    } else if (e.key === 'Backspace' && !text && items.length) {
      setItems(items.slice(0, -1));
    }
  };

  return { items, setItems, text, setText, add, remove, onKey };
}
