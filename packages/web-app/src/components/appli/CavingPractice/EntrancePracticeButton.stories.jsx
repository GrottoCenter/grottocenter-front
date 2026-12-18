import { useState } from 'react';
import { NONE, GOAL, VISITED } from '@/utils/entrancePractice';
import EntrancePracticeButton from './EntrancePracticeButton';

const InteractiveButton = () => {
  const [status, setStatus] = useState(NONE);
  return (
    <EntrancePracticeButton
      entrance={{ id: 42, name: 'Gouffre Berger' }}
      status={status}
      isSaving={false}
      updateStatus={async (_, next) => setStatus(next)}
    />
  );
};

export default {
  title: 'Application/Caving practice/Entrance status',
  component: EntrancePracticeButton,
  args: {
    entrance: { id: 42, name: 'Gouffre Berger' },
    status: NONE,
    isSaving: false,
    updateStatus: async () => {}
  }
};

export const Interactive = { render: () => <InteractiveButton /> };
export const Goal = { args: { status: GOAL } };
export const Visited = { args: { status: VISITED } };
export const Saving = { args: { status: GOAL, isSaving: true } };
