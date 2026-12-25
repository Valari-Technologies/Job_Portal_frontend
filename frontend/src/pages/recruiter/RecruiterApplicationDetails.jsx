import { Navigate, useParams } from 'react-router-dom';

// Notifications link to one application: open its details on the applications page.
export default function RecruiterApplicationDetails() {
  const { applicationId } = useParams();

  return <Navigate to={`/recruiter/applications?open=${encodeURIComponent(applicationId)}`} replace />;
}
