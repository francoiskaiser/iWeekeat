import { useCallback } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { categoryColors, palette } from '@/constants/theme';
import { categoryLook } from '@/utils/recipeCategories';
import type { RecipeCategory } from '@/types';

export function useThemeColors() {
  const { isDarkMode } = useTheme();
  const p = palette(isDarkMode);

  /** Couleurs et icone d'une categorie du foyer, d'apres son nom. */
  const forCategoryName = useCallback((name: string | undefined) => {
    const look = categoryLook(name);
    return { ...categoryColors(look.key, isDarkMode), icon: look.icon };
  }, [isDarkMode]);

  /** Couleurs d'une categorie du catalogue. */
  const forRecipeCategory = useCallback(
    (id: RecipeCategory) => categoryColors(id, isDarkMode),
    [isDarkMode],
  );

  return {
    ...p,
    isDarkMode,
    // Anciens noms, encore utilises par les ecrans.
    accent: p.accentText,
    forCategoryName,
    forRecipeCategory,
  };
}
