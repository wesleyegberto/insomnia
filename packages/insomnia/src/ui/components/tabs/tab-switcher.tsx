import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'react-router';

import { type BaseTab, useInsomniaTabContext } from '../../context/app/insomnia-tab-context';
import { useDocBodyKeyboardShortcuts } from '../keydown-binder';
import { cycleIndex, getRecentTabs } from './recent-tabs';
import { REQUEST_METHOD_STYLE_MAP } from './tab';

// Modifier keys that, once released, confirm the highlighted tab (like Ctrl+Tab in browsers / Alt+Tab in OSes)
const MODIFIER_KEYS = ['Control', 'Alt', 'Meta'] as const;

interface SwitcherState {
  tabs: BaseTab[];
  selectedIndex: number;
  heldModifiers: string[];
}

/**
 * Popup listing the open tabs of the organization, most recently used first.
 * Opened with the `tab_switcher` hotkey (Ctrl+Tab by default): keep the modifier held and press the hotkey again
 * (or Shift+Tab / arrow keys) to move the selection, then release the modifier or press Enter to switch.
 * Escape, clicking outside, or losing window focus dismisses it.
 */
export const TabSwitcher = () => {
  const { organizationId } = useParams();
  const { appTabsRef, changeActiveTab } = useInsomniaTabContext();
  const [state, setState] = useState<SwitcherState | null>(null);
  // mirror of `state` so key handlers always read the latest value, even between renders
  const stateRef = useRef<SwitcherState | null>(null);
  const selectedItemRef = useRef<HTMLLIElement>(null);

  const updateState = useCallback((next: SwitcherState | null) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const move = useCallback(
    (step: 1 | -1) => {
      const current = stateRef.current;
      if (!current) {
        return;
      }
      updateState({ ...current, selectedIndex: cycleIndex(current.selectedIndex, step, current.tabs.length) });
    },
    [updateState],
  );

  const commit = useCallback(
    (index?: number) => {
      const current = stateRef.current;
      updateState(null);
      const target = current?.tabs[index ?? current.selectedIndex];
      // the first entry is the already active tab, nothing to switch to
      if (target && target !== current?.tabs[0]) {
        changeActiveTab(target.id, { navigate: true });
      }
    },
    [changeActiveTab, updateState],
  );

  const open = useCallback(
    (event: KeyboardEvent) => {
      const orgTabs = organizationId ? appTabsRef?.current?.[organizationId] : undefined;
      if (!orgTabs || orgTabs.tabList.length < 2) {
        return;
      }
      const heldModifiers = MODIFIER_KEYS.filter(key => event.getModifierState(key));
      updateState({
        tabs: getRecentTabs(orgTabs.tabList, orgTabs.activeTabId, orgTabs.tabHistory),
        // start on the previously used tab, like Alt+Tab
        selectedIndex: 1,
        heldModifiers,
      });
    },
    [appTabsRef, organizationId, updateState],
  );

  useDocBodyKeyboardShortcuts({
    tab_switcher: event => {
      event.preventDefault();
      if (stateRef.current) {
        move(1);
      } else {
        open(event);
      }
    },
  });

  const isOpen = state !== null;
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const handlers: Record<string, () => void> = {
        ArrowDown: () => move(1),
        ArrowUp: () => move(-1),
        Enter: () => commit(),
        Escape: () => updateState(null),
        // Ctrl+Tab (forward) is handled by the hotkey; Ctrl+Shift+Tab goes backwards
        Tab: () => event.shiftKey && move(-1),
      };
      const handler = handlers[event.key];
      if (handler) {
        event.preventDefault();
        event.stopPropagation();
        handler();
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (stateRef.current?.heldModifiers.includes(event.key)) {
        commit();
      }
    };

    const handleBlur = () => updateState(null);

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', handleBlur);
    };
  }, [commit, isOpen, move, updateState]);

  useEffect(() => {
    selectedItemRef.current?.scrollIntoView({ block: 'nearest' });
  }, [state?.selectedIndex]);

  if (!state) {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 pt-24"
      onMouseDown={() => updateState(null)}
    >
      <div
        role="dialog"
        aria-label="Recent tabs"
        data-testid="tab-switcher"
        className="flex max-h-[60vh] w-[32rem] max-w-[90vw] flex-col overflow-hidden rounded-md border border-solid border-(--hl-md) bg-(--color-bg) text-(--color-font) shadow-lg"
        // keep the click inside the dialog from reaching the backdrop
        onMouseDown={event => {
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <ul role="listbox" aria-label="Recent tabs" className="m-0 flex list-none flex-col overflow-y-auto p-1">
          {state.tabs.map((tab, index) => {
            const isSelected = index === state.selectedIndex;
            return (
              <li
                key={tab.id}
                ref={isSelected ? selectedItemRef : undefined}
                role="option"
                aria-selected={isSelected}
                data-testid={`tab-switcher-item-${tab.id}`}
                onClick={() => commit(index)}
                className={`flex cursor-pointer items-center gap-2 rounded-xs px-2 py-1.5 ${
                  isSelected ? 'bg-(--hl-sm)' : 'hover:bg-(--hl-xs)'
                }`}
              >
                <span
                  className={`flex w-14 shrink-0 items-center justify-center truncate rounded-xs border border-solid border-(--hl-sm) text-[0.65rem] ${REQUEST_METHOD_STYLE_MAP[tab.method || tab.tag || ''] ?? ''}`}
                >
                  {tab.tag || tab.type}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm">{tab.name}</span>
                  <span className="truncate text-xs text-(--hl)">
                    {tab.projectName} / {tab.workspaceName}
                  </span>
                </span>
                {index === 0 && <span className="shrink-0 text-xs text-(--hl)">Current</span>}
              </li>
            );
          })}
        </ul>
      </div>
    </div>,
    document.body,
  );
};
