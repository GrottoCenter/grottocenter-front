import 'leaflet/dist/leaflet.css';
import CavingPracticeContent from './index';

const person = {
  id: 7,
  goalEntrances: [
    { id: 42, name: 'Gouffre Berger', latitude: 45.18, longitude: 5.58 },
    { id: 43, name: 'Entrée sans coordonnées', latitude: null, longitude: null }
  ],
  exploredEntrances: [
    { id: 44, name: 'Grotte de Choranche', latitude: 45.07, longitude: 5.39 }
  ],
  organizations: []
};

export default {
  title: 'Application/Caving practice/Overview',
  component: CavingPracticeContent,
  args: { person }
};

export const PublicProfile = {};
export const OwnProfile = { args: { isOwner: true } };
export const GoalsOnly = {
  args: { person: { ...person, exploredEntrances: [] } }
};
export const Empty = {
  args: { person: { id: 7 }, isOwner: true, canManage: true }
};
