import React from 'react';
import { useNavigate } from 'react-router-dom';
import '/src/index.css'; // Importing your new standard CSS

export default function FreelancerDashboard() {
  const navigate = useNavigate();

  const handleLogout = () => {
    const confirmLogout = window.confirm("Are you sure you want to logout?");
    if (confirmLogout) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('role');
      navigate('/auth', { replace: true });
    }
  };

  return (
    <div className="dashboard-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <h2 className="sidebar-title">MatchWork AI</h2>
          <nav>
            <a href="#" className="nav-link active">Dashboard</a>
            <a href="#" className="nav-link">My Applications</a>
            <a href="#" className="nav-link">Profile & Resume</a>
          </nav>
        </div>

        {/* Logout Button */}
        <div style={{ paddingBottom: '20px' }}>
          <button 
            onClick={handleLogout}
            style={{
              width: '100%',
              padding: '10px',
              backgroundColor: '#ff4b2b',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main-content">
        <header>
          <h1 className="header-title">Welcome back, Freelancer!</h1>
          <p className="header-subtitle">Here are your top AI-matched projects for today.</p>
        </header>

        {/* AI Projects Grid */}
        <div className="projects-grid">
          {/* Project Card 1 */}
          <div className="project-card">
            <h3 className="project-title">Senior React Developer</h3>
            <p className="project-company">TechCorp Inc. • Remote</p>
            
            <div className="tag-container">
              <span className="match-badge">95% Match</span>
              <span className="skill-tag">React</span>
              <span className="skill-tag">Redux</span>
            </div>
            
            <button className="action-chn">Apply Now</button>
          </div>

          {/* Project Card 2 */}
          <div className="project-card">
            <h3 className="project-title">Frontend UI/UX Implementation</h3>
            <p className="project-company">StartupX • Contract</p>
            
            <div className="tag-container">
              <span className="match-badge">82% Match</span>
              <span className="skill-tag">Tailwind</span>
              <span className="skill-tag">Figma</span>
            </div>
            
            <button className="action-btn">Apply Now</button>
          </div>
        </div>
      </main>
    </div>
  );
}