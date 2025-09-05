import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './App.css';

// Import Shadcn components
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from './components/ui/sheet';
import { Switch } from './components/ui/switch';
import { Badge } from './components/ui/badge';
import { Separator } from './components/ui/separator';
import { useToast } from './hooks/use-toast';
import { Toaster } from './components/ui/toaster';

// Icons
import { 
  Menu, 
  BookOpen, 
  FileQuestion, 
  FileText, 
  Bell, 
  Calendar, 
  Users, 
  BarChart3, 
  Settings, 
  Moon, 
  Sun,
  LogOut,
  MessageSquare,
  Phone,
  Upload,
  School,
  ChevronRight,
  ArrowLeft
} from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Auth Context
const AuthContext = React.createContext();

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`);
      setUser(response.data);
    } catch (error) {
      console.error('Failed to fetch user:', error);
      logout();
    } finally {
      setLoading(false);
    }
  };

  const login = (token, userData) => {
    localStorage.setItem('token', token);
    setToken(token);
    setUser(userData);
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    delete axios.defaults.headers.common['Authorization'];
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

const useAuth = () => {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Login Component
const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { toast } = useToast();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await axios.post(`${API}/auth/login`, {
        username,
        password
      });

      login(response.data.token, response.data.user);
      toast({
        title: "Login successful",
        description: `Welcome back, ${response.data.user.username}!`
      });
    } catch (error) {
      toast({
        title: "Login failed",
        description: error.response?.data?.detail || "Invalid credentials",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold text-gray-800">NoteKhata</CardTitle>
          <p className="text-gray-600">Sign in to your account</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                required
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
          <div className="mt-4 text-sm text-gray-600 text-center">
            <p>Test accounts:</p>
            <p>admin:aaaaaaaa | teacher:aaaaaaaa | student:aaaaaaaa</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// University Selection Component
const UniversitySelection = () => {
  const [universities, setUniversities] = useState([]);
  const [selectedUniversity, setSelectedUniversity] = useState('');
  const [loading, setLoading] = useState(false);
  const { user, logout } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchUniversities();
  }, []);

  const fetchUniversities = async () => {
    try {
      const response = await axios.get(`${API}/universities`);
      setUniversities(response.data);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch universities",
        variant: "destructive"
      });
    }
  };

  const handleUniversitySelect = async () => {
    if (!selectedUniversity) return;

    setLoading(true);
    try {
      await axios.put(`${API}/users/${user.id}/select-university?university_id=${selectedUniversity}`);
      toast({
        title: "Success",
        description: "University selected successfully"
      });
      window.location.reload(); // Refresh to update user data
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to select university",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold text-gray-800">Select Your University</CardTitle>
          <p className="text-gray-600">Choose your university to get started</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="university">University</Label>
            <Select value={selectedUniversity} onValueChange={setSelectedUniversity}>
              <SelectTrigger>
                <SelectValue placeholder="Select a university" />
              </SelectTrigger>
              <SelectContent>
                {universities.map((uni) => (
                  <SelectItem key={uni.id} value={uni.id}>
                    {uni.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button 
            onClick={handleUniversitySelect} 
            className="w-full" 
            disabled={!selectedUniversity || loading}
          >
            {loading ? 'Selecting...' : 'Continue'}
          </Button>
          <Button variant="outline" onClick={logout} className="w-full">
            Back to Login
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

// Theme Context
const ThemeContext = React.createContext();

const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(false);

  const toggleTheme = () => {
    setIsDark(!isDark);
    document.documentElement.classList.toggle('dark');
  };

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

const useTheme = () => {
  const context = React.useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

// Navigation Drawer Component
const NavigationDrawer = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const menuItems = [
    { icon: Users, label: 'Communities', path: '/communities' },
    { icon: Phone, label: 'Phonebook', path: '/phonebook' },
    { icon: Upload, label: 'Submit Notes', path: '/submit-notes' },
    { icon: School, label: 'Manage My School', path: '/manage-school' },
    { icon: Settings, label: 'Settings', path: '/settings' },
    { icon: MessageSquare, label: 'Send Feedback', path: '/feedback' },
    { icon: Phone, label: 'Contact Us', path: '/contact' },
  ];

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="left" className="w-80">
        <SheetHeader>
          <SheetTitle className="text-left">NoteKhata</SheetTitle>
          <SheetDescription className="text-left">
            Educational Resource Platform
          </SheetDescription>
        </SheetHeader>
        
        <div className="mt-8 space-y-6">
          {/* User Profile */}
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 dark:text-gray-100">{user?.username || 'User'}</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">{user?.username}@notekhata.com</p>
            <Badge variant="secondary" className="mt-2">
              {user?.role || 'Student'}
            </Badge>
          </div>

          {/* Theme Toggle */}
          <div className="flex items-center justify-between py-2">
            <div className="flex items-center space-x-2">
              {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              <span className="text-sm font-medium">Dark Mode</span>
            </div>
            <Switch checked={isDark} onCheckedChange={toggleTheme} />
          </div>

          <Separator />

          {/* Menu Items */}
          <nav className="space-y-2">
            {menuItems.map((item) => (
              <button
                key={item.path}
                className="w-full flex items-center space-x-3 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                onClick={() => {
                  // Navigate to item.path when routing is implemented
                  onClose();
                }}
              >
                <item.icon className="h-5 w-5 text-gray-600 dark:text-gray-400" />
                <span className="text-sm font-medium">{item.label}</span>
              </button>
            ))}
          </nav>

          <Separator />

          {/* Logout */}
          <button
            onClick={() => {
              logout();
              onClose();
            }}
            className="w-full flex items-center space-x-3 px-3 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400 transition-colors"
          >
            <LogOut className="h-5 w-5" />
            <span className="text-sm font-medium">Logout</span>
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
};

// Homepage Component
const Homepage = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  const pinnedCourses = [
    'Physics 1', 'Math 1', 'Chemistry 1', 'Biology', 'Bangla'
  ];

  const mainButtons = [
    { icon: BookOpen, label: 'Notes', path: '/notes', color: 'bg-blue-500' },
    { icon: FileQuestion, label: 'Question Bank', path: '/questions', color: 'bg-green-500' },
    { icon: BarChart3, label: 'Report', path: '/report', color: 'bg-purple-500' },
    { icon: Bell, label: 'Notice', path: '/notice', color: 'bg-orange-500' },
    { icon: FileText, label: 'Syllabus', path: '/syllabus', color: 'bg-teal-500' },
    { icon: Calendar, label: 'Routine', path: '/routine', color: 'bg-indigo-500' },
    { icon: BarChart3, label: 'Result', path: '/result', color: 'bg-red-500' },
    { icon: Settings, label: 'Tools', path: '/tools', color: 'bg-gray-500' },
  ];

  const handleButtonClick = (path) => {
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center space-x-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">NoteKhata</h1>
          </div>
          <Badge variant="secondary">{user?.role}</Badge>
        </div>
      </header>

      {/* Content */}
      <main className="p-4 space-y-6">
        {/* Pinned Courses */}
        <section>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">Pinned Courses</h2>
          <div className="grid grid-cols-5 gap-2">
            {pinnedCourses.map((course, index) => (
              <Button
                key={index}
                variant="outline"
                size="sm"
                className="h-12 text-xs"
              >
                {course}
              </Button>
            ))}
          </div>
        </section>

        {/* Main Buttons */}
        <section>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">Quick Access</h2>
          <div className="grid grid-cols-2 gap-4">
            {mainButtons.map((button) => (
              <Card key={button.path} className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => handleButtonClick(button.path)}>
                <CardContent className="flex items-center space-x-4 p-4">
                  <div className={`p-3 rounded-lg ${button.color}`}>
                    <button.icon className="h-6 w-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium text-gray-900 dark:text-gray-100">{button.label}</h3>
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      {/* Navigation Drawer */}
      <NavigationDrawer 
        isOpen={drawerOpen} 
        onClose={() => setDrawerOpen(false)} 
      />
    </div>
  );
};

// Notes Component
const Notes = () => {
  const [university, setUniversity] = useState(null);
  const [currentView, setCurrentView] = useState('levels'); // levels, subjects, resources
  const [selectedLevel, setSelectedLevel] = useState(null);
  const [selectedSemester, setSelectedSemester] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (user?.university_id) {
      fetchUniversityStructure();
    }
  }, [user]);

  const fetchUniversityStructure = async () => {
    try {
      const response = await axios.get(`${API}/universities/${user.university_id}/structure`);
      setUniversity(response.data);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch university structure",
        variant: "destructive"
      });
    }
  };

  const fetchSubjects = async (level, semester) => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/universities/${user.university_id}/levels/${level}/semesters/${semester}/subjects`);
      setSubjects(response.data);
      setCurrentView('subjects');
      setSelectedLevel(level);
      setSelectedSemester(semester);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch subjects",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchResources = async (subject) => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/subjects/${subject.id}/resources`);
      setResources(response.data);
      setSelectedSubject(subject);
      setCurrentView('resources');
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch resources",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const renderLevelsAndSemesters = () => {
    if (!university) return null;

    const levels = [];
    for (let level = 1; level <= university.levels; level++) {
      levels.push(
        <div key={level} className="space-y-2">
          <h3 className="font-medium text-gray-900 dark:text-gray-100">Level {level}</h3>
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: university.semesters_per_level }, (_, i) => (
              <Button
                key={i + 1}
                variant="outline"
                onClick={() => fetchSubjects(level, i + 1)}
                className="justify-start"
              >
                Semester {i + 1}
              </Button>
            ))}
          </div>
        </div>
      );
    }
    return levels;
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
      <Card className="max-w-4xl mx-auto">
        <CardHeader className="flex flex-row items-center space-y-0">
          {currentView !== 'levels' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (currentView === 'resources') {
                  setCurrentView('subjects');
                } else {
                  setCurrentView('levels');
                }
              }}
              className="mr-2"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <div>
            <CardTitle>
              {currentView === 'levels' && 'Select Level & Semester'}
              {currentView === 'subjects' && `Level ${selectedLevel} - Semester ${selectedSemester} Subjects`}
              {currentView === 'resources' && `${selectedSubject?.name} Resources`}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : (
            <>
              {currentView === 'levels' && (
                <div className="space-y-6">
                  {renderLevelsAndSemesters()}
                </div>
              )}

              {currentView === 'subjects' && (
                <div className="grid gap-4">
                  {subjects.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">No subjects found for this level and semester.</p>
                  ) : (
                    subjects.map((subject) => (
                      <Card key={subject.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => fetchResources(subject)}>
                        <CardContent className="flex items-center justify-between p-4">
                          <div>
                            <h3 className="font-medium">{subject.name}</h3>
                            <p className="text-sm text-gray-500">Level {subject.level}, Semester {subject.semester}</p>
                          </div>
                          <ChevronRight className="h-5 w-5 text-gray-400" />
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              )}

              {currentView === 'resources' && (
                <div className="space-y-4">
                  {resources.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">No resources available for this subject.</p>
                  ) : (
                    resources.map((resource) => (
                      <Card key={resource.id}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="font-medium">{resource.name}</h3>
                              <p className="text-sm text-gray-500">
                                Type: {resource.type.toUpperCase()} | Uploaded by: {resource.uploader_name}
                              </p>
                            </div>
                            <Button asChild>
                              <a href={resource.url} target="_blank" rel="noopener noreferrer">
                                Open
                              </a>
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

// Placeholder Components for other pages
const PlaceholderPage = ({ title }) => (
  <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
    <Card className="max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-gray-600 dark:text-gray-400">This page is coming soon!</p>
      </CardContent>
    </Card>
  </div>
);

// Main App Component
function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <div className="App">
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginRoute />} />
              <Route path="/university-selection" element={<UniversitySelectionRoute />} />
              <Route path="/" element={<ProtectedRoute><Homepage /></ProtectedRoute>} />
              <Route path="/notes" element={<ProtectedRoute><Notes /></ProtectedRoute>} />
              <Route path="/questions" element={<ProtectedRoute><PlaceholderPage title="Question Bank" /></ProtectedRoute>} />
              <Route path="/report" element={<ProtectedRoute><PlaceholderPage title="Report" /></ProtectedRoute>} />
              <Route path="/notice" element={<ProtectedRoute><PlaceholderPage title="Notice" /></ProtectedRoute>} />
              <Route path="/syllabus" element={<ProtectedRoute><PlaceholderPage title="Syllabus" /></ProtectedRoute>} />
              <Route path="/routine" element={<ProtectedRoute><PlaceholderPage title="Routine" /></ProtectedRoute>} />
              <Route path="/result" element={<ProtectedRoute><PlaceholderPage title="Result" /></ProtectedRoute>} />
              <Route path="/tools" element={<ProtectedRoute><PlaceholderPage title="Tools" /></ProtectedRoute>} />
              <Route path="/communities" element={<ProtectedRoute><PlaceholderPage title="Communities" /></ProtectedRoute>} />
              <Route path="/phonebook" element={<ProtectedRoute><PlaceholderPage title="Phonebook" /></ProtectedRoute>} />
              <Route path="/submit-notes" element={<ProtectedRoute><PlaceholderPage title="Submit Notes" /></ProtectedRoute>} />
              <Route path="/manage-school" element={<ProtectedRoute><PlaceholderPage title="Manage My School" /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute><PlaceholderPage title="Settings" /></ProtectedRoute>} />
              <Route path="/feedback" element={<ProtectedRoute><PlaceholderPage title="Send Feedback" /></ProtectedRoute>} />
              <Route path="/contact" element={<ProtectedRoute><PlaceholderPage title="Contact Us" /></ProtectedRoute>} />
            </Routes>
          </BrowserRouter>
          <Toaster />
        </div>
      </AuthProvider>
    </ThemeProvider>
  );
}

// Route Guards
const LoginRoute = () => {
  const { user, loading } = useAuth();
  
  if (loading) return <div>Loading...</div>;
  if (user) {
    return user.university_selected ? <Navigate to="/" replace /> : <Navigate to="/university-selection" replace />;
  }
  return <Login />;
};

const UniversitySelectionRoute = () => {
  const { user, loading } = useAuth();
  
  if (loading) return <div>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.university_selected) return <Navigate to="/" replace />;
  return <UniversitySelection />;
};

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) return <div>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.university_selected) return <Navigate to="/university-selection" replace />;
  return children;
};

export default App;