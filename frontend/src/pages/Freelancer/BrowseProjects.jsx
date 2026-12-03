import FreelancerLayout from '../../components/freelancer/FreelancerLayout';
import JobFeed from '../../components/freelancer/JobFeed';

export default function BrowseProjects() {
  return (
    <FreelancerLayout
      title="Find projects"
      subtitle="Search every open job and filter by keyword, tech stack or budget."
    >
      <JobFeed defaultSort="newest" wide />
    </FreelancerLayout>
  );
}
