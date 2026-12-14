import MessageParticipant from './MessageParticipant';

const meta = {
  title: 'Pages/Messages/MessageParticipant',
  component: MessageParticipant,
  args: {
    participant: {
      id: 42,
      nickname: 'Camille',
      language: 'fra',
      groups: [{ name: 'Moderator' }, { name: 'Leader' }]
    }
  }
};

export default meta;

export const Recipient = {};
export const ConversationHeader = { args: { heading: 'h2' } };
export const WithoutProfileDetails = {
  args: { participant: { id: 42, nickname: 'Camille', language: '000' } }
};
