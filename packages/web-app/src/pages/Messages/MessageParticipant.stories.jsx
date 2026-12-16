import MessageParticipant from './MessageParticipant';

const meta = {
  title: 'Pages/Messages/MessageParticipant',
  component: MessageParticipant,
  args: {
    heading: 'h2',
    participant: {
      id: 42,
      nickname: 'Camille',
      language: 'fra',
      groups: [{ name: 'Moderator' }, { name: 'User' }, { name: 'Leader' }]
    }
  }
};

export default meta;

export const ConversationHeader = {};
export const WithoutPreferredLanguage = {
  args: { participant: { id: 42, nickname: 'Camille', language: '000' } }
};
