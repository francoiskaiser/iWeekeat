import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * Bouton « retour » d'Android : tant que `active` est vrai (une fiche, une
 * feuille ou un sous-niveau est ouvert), un appui sur retour appelle
 * `onBack` au lieu de quitter l'ecran ou l'application.
 *
 * Sur le telephone (application installee), on ecoute le bouton materiel.
 * Dans le navigateur (version web, ajoutee a l'ecran d'accueil ou non),
 * le bouton retour remonte l'historique : chaque element ouvert y ajoute une
 * etape, et revenir sur l'etape precedente le ferme. Quand l'element se
 * ferme autrement (croix, bouton), son etape est retiree de l'historique.
 */
export function useBackClose(active: boolean, onBack: () => void): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;

    if (Platform.OS !== 'web') {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onBackRef.current();
        return true;
      });
      return () => sub.remove();
    }

    if (typeof window === 'undefined' || !window.history) return;
    const entry = webHistory.open(() => onBackRef.current());
    return () => webHistory.close(entry);
  }, [active]);
}

// --- Navigateur : pile des elements ouverts, chacun avec son etape d'historique ---

const MARK = '__iweekeatBack';

interface Entry {
  id: number;
  onBack: () => void;
  /** Ferme par le bouton retour : son etape a deja quitte l'historique. */
  popped: boolean;
}

const webHistory = (() => {
  let nextId = 1;
  const stack: Entry[] = [];
  // Retours declenches par nous (pour retirer une etape) a ne pas traiter.
  let ignorePops = 0;
  let listening = false;

  const landedId = (): number => {
    const state = window.history.state as Record<string, unknown> | null;
    const value = state?.[MARK];
    return typeof value === 'number' ? value : 0;
  };

  const onPopState = () => {
    if (ignorePops > 0) { ignorePops -= 1; return; }
    // On ferme tout ce qui a ete ouvert apres l'etape sur laquelle on arrive.
    const landed = landedId();
    while (stack.length > 0 && stack[stack.length - 1].id > landed) {
      const top = stack.pop()!;
      top.popped = true;
      top.onBack();
    }
  };

  const listen = () => {
    if (listening) return;
    window.addEventListener('popstate', onPopState);
    listening = true;
  };

  return {
    open(onBack: () => void): Entry {
      listen();
      const entry: Entry = { id: nextId++, onBack, popped: false };
      stack.push(entry);
      // On garde l'etat du routeur pour qu'il ne voie aucun changement de page.
      const current = (window.history.state ?? {}) as Record<string, unknown>;
      window.history.pushState({ ...current, [MARK]: entry.id }, '', window.location.href);
      return entry;
    },
    close(entry: Entry) {
      const index = stack.indexOf(entry);
      if (index >= 0) stack.splice(index, 1);
      if (entry.popped) return;
      // Fermeture par l'interface : on retire notre etape si elle est en haut
      // de l'historique (sinon l'utilisateur a navigue depuis, on la laisse).
      if (landedId() === entry.id) {
        ignorePops += 1;
        window.history.back();
      }
    },
  };
})();
