'use client';

import React, { useState, KeyboardEvent } from 'react';
import { X, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

const SUGGESTIONS = [
  'egg', 'rice', 'chicken', 'garlic', 'onion', 'tomato', 'butter', 'flour',
  'milk', 'beef', 'pasta', 'cheese', 'potato', 'carrot', 'lemon', 'olive oil',
];

interface IngredientInputProps {
  ingredients: string[];
  onChange: (ingredients: string[]) => void;
  disabled?: boolean;
}

export function IngredientInput({ ingredients, onChange, disabled }: IngredientInputProps) {
  const [inputValue, setInputValue] = useState('');

  const add = (value: string) => {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed || ingredients.includes(trimmed)) return;
    onChange([...ingredients, trimmed]);
    setInputValue('');
  };

  const remove = (ingredient: string) => {
    onChange(ingredients.filter((i) => i !== ingredient));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(inputValue);
    } else if (e.key === 'Backspace' && !inputValue && ingredients.length > 0) {
      remove(ingredients[ingredients.length - 1]);
    }
  };

  const unusedSuggestions = SUGGESTIONS.filter(
    (s) => !ingredients.includes(s)
  ).slice(0, 8);

  return (
    <div className="flex flex-col gap-3">
      {/* Tag input */}
      <div
        className={cn(
          'flex flex-wrap gap-2 min-h-[48px] p-2 border border-border rounded-lg bg-background cursor-text',
          disabled && 'opacity-60 pointer-events-none'
        )}
        onClick={() => document.getElementById('ingredient-input')?.focus()}
      >
        {ingredients.map((ing) => (
          <span
            key={ing}
            className="inline-flex items-center gap-1 bg-brand/10 text-brand border border-brand/20 rounded-md px-2.5 py-0.5 text-sm font-medium"
          >
            {ing}
            <button
              type="button"
              onClick={() => remove(ing)}
              className="hover:text-brand/60 transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <input
          id="ingredient-input"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={ingredients.length === 0 ? 'Type an ingredient and press Enter...' : ''}
          className="flex-1 min-w-[180px] outline-none text-sm bg-transparent text-foreground placeholder:text-muted-foreground py-0.5 px-1"
          disabled={disabled}
        />
      </div>

      {/* Quick-add suggestions */}
      {unusedSuggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <span className="text-xs text-muted-foreground self-center">Quick add:</span>
          {unusedSuggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              disabled={disabled}
              className="inline-flex items-center gap-0.5 text-xs px-2 py-1 rounded-md border border-border hover:border-brand hover:text-brand transition-colors text-muted-foreground"
            >
              <Plus className="w-2.5 h-2.5" />
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
