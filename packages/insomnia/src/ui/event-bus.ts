type EventHandler = (...args: any[]) => void;

export const OAUTH2_AUTHORIZATION_STATUS_CHANGE = 'OAUTH2_AUTHORIZATION_STATUS_CHANGE';
// Asks the current workspace to open its environments edit modal (the picker's manage
// dialog) with an environment preselected. Emitted from editors whose "open variable
// source" action targets a collection environment of the workspace they belong to.
export const OPEN_ENVIRONMENTS_MODAL = 'OPEN_ENVIRONMENTS_MODAL';

type UIEventType =
  | 'CLOSE_TAB'
  | 'CHANGE_ACTIVE_ENV'
  | typeof OAUTH2_AUTHORIZATION_STATUS_CHANGE
  | typeof OPEN_ENVIRONMENTS_MODAL;
class EventBus {
  private events: Record<UIEventType, EventHandler[]> = {
    CLOSE_TAB: [],
    CHANGE_ACTIVE_ENV: [],
    [OAUTH2_AUTHORIZATION_STATUS_CHANGE]: [],
    [OPEN_ENVIRONMENTS_MODAL]: [],
  };

  // Subscribe to event, returns unsubscribe function
  on(event: UIEventType, handler: EventHandler): () => void {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].push(handler);
    return () => this.off(event, handler);
  }

  // Unsubscribe from event
  off(event: UIEventType, handler: EventHandler): void {
    if (!this.events[event]) {
      return;
    }
    this.events[event] = this.events[event].filter(h => h !== handler);
  }

  // emit event
  emit(event: UIEventType, ...args: any[]): void {
    if (!this.events[event]) {
      return;
    }
    this.events[event].forEach(handler => handler(...args));
  }
}

const uiEventBus = new EventBus();
export default uiEventBus;
