export const idle = { mode: 'idle' };

export const isPositioning = ({ mode }) =>
  mode === 'placing' || mode === 'move';

export const drawingInteractionReducer = (state, event) => {
  switch (event.type) {
    case 'menu':
      return { mode: 'menu', anchor: event.anchor };
    case 'place':
      // A context menu already has a precise location. From the panel the
      // user positions a draft first, then confirms it to open the form.
      return state.mode === 'menu'
        ? { mode: event.action, position: state.anchor.position }
        : { mode: 'placing', action: event.action, position: event.position };
    case 'move':
      return { mode: 'move', pointId: event.pointId, position: event.position };
    case 'position':
      return isPositioning(state)
        ? { ...state, position: event.position }
        : state;
    case 'confirm':
      return state.mode === 'placing'
        ? { mode: state.action, position: state.position }
        : state;
    case 'edit':
    case 'remove':
      return { mode: event.type, pointId: event.pointId };
    case 'submit':
      return { ...state, hasSubmitted: true };
    case 'removed':
      // A delayed response may arrive after the user opened another action.
      return state.mode === 'remove' && state.pointId === event.pointId
        ? idle
        : state;
    case 'interrupt':
      return isPositioning(state) ? state : idle;
    case 'cancel':
      return idle;
    default:
      return state;
  }
};
