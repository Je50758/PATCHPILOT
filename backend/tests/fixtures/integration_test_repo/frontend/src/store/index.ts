/**
 * Store index - self-referencing for singleton pattern
 */
export { store } from './index';

export const store = {
  state: {},
  dispatch: (action: string) => console.log(action),
};
