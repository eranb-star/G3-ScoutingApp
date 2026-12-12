import {Navigate} from 'react-router-dom';
// Preserve old control links while giving operators one unambiguous public-display workspace.
export default function CompetitionControlPage(){return <Navigate to="/competition/display?manage=1" replace/>;}
