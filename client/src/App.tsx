
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { trpc } from '@/utils/trpc';
import { useState, useEffect, useCallback, useRef } from 'react';
import type { 
  User, 
  Subject, 
  StudySession, 
  StudyGroup, 
  Achievement, 
  UserAchievement, 
  ShopItem,
  CreateSubjectInput,
  CreateStudySessionInput,
  CreateStudyGroupInput,
  JoinGroupInput
} from '../../server/src/schema';

// Timer states
type TimerState = 'idle' | 'running' | 'paused' | 'completed';
type SessionType = 'focus' | 'short_break' | 'long_break';

function App() {
  // User state
  const [user, setUser] = useState<User | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [userAchievements, setUserAchievements] = useState<UserAchievement[]>([]);
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);

  // Timer state
  const [timerState, setTimerState] = useState<TimerState>('idle');
  const [timeLeft, setTimeLeft] = useState(25 * 60); // 25 minutes in seconds
  const [sessionType, setSessionType] = useState<SessionType>('focus');
  const [selectedSubject, setSelectedSubject] = useState<number | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);
  const [sessionNotes, setSessionNotes] = useState('');

  // Form states
  const [newSubject, setNewSubject] = useState<Omit<CreateSubjectInput, 'user_id'>>({
    name: '',
    color: '#FF6B6B'
  });
  const [newGroup, setNewGroup] = useState<Omit<CreateStudyGroupInput, 'owner_id'>>({
    name: '',
    description: '',
    max_members: 10,
    is_public: true
  });
  const [joinGroupCode, setJoinGroupCode] = useState('');

  // UI state
  const [activeTab, setActiveTab] = useState('timer');
  const [isLoading, setIsLoading] = useState(false);

  // Timer reference
  const timerRef = useRef<number | null>(null);

  // Session duration presets
  const sessionDurations = {
    focus: 25 * 60,
    short_break: 5 * 60,
    long_break: 15 * 60
  };

  // User ID for demo (in real app, this would come from authentication)
  const userId = 1;

  // Load user data
  const loadUserData = useCallback(async () => {
    try {
      const [userProfile, userSubjects, userSessions, userGroups, allAchievements, userAchievs, items] = await Promise.all([
        trpc.getUserProfile.query(userId),
        trpc.getUserSubjects.query(userId),
        trpc.getUserSessions.query({ userId, limit: 10 }),
        trpc.getUserGroups.query(userId),
        trpc.getAchievements.query(),
        trpc.getUserAchievements.query(userId),
        trpc.getShopItems.query()
      ]);

      setUser(userProfile);
      setSubjects(userSubjects);
      setSessions(userSessions);
      setGroups(userGroups);
      setAchievements(allAchievements);
      setUserAchievements(userAchievs);
      setShopItems(items);
    } catch (error) {
      console.error('Failed to load user data:', error);
    }
  }, []);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  // Timer functions
  const startTimer = useCallback(async () => {
    if (timerState === 'idle') {
      try {
        setIsLoading(true);
        const sessionInput: CreateStudySessionInput = {
          user_id: userId,
          subject_id: selectedSubject || undefined,
          duration_minutes: Math.floor(timeLeft / 60),
          session_type: sessionType,
          notes: sessionNotes || undefined
        };

        const newSession = await trpc.startStudySession.mutate(sessionInput);
        setCurrentSessionId(newSession.id);
      } catch (error) {
        console.error('Failed to start session:', error);
        setIsLoading(false);
        return;
      }
    }

    setTimerState('running');
    setIsLoading(false);

    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setTimerState('completed');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [timerState, timeLeft, sessionType, selectedSubject, sessionNotes]);

  const pauseTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setTimerState('paused');
  }, []);

  const resetTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setTimerState('idle');
    setTimeLeft(sessionDurations[sessionType]);
    setCurrentSessionId(null);
  }, [sessionType, sessionDurations]);

  const completeSession = useCallback(async () => {
    if (currentSessionId) {
      try {
        await trpc.completeStudySession.mutate({
          session_id: currentSessionId,
          actual_duration_minutes: Math.floor((sessionDurations[sessionType] - timeLeft) / 60)
        });
        
        // Reload user data to update stats
        await loadUserData();
      } catch (error) {
        console.error('Failed to complete session:', error);
      }
    }
    resetTimer();
  }, [currentSessionId, sessionType, timeLeft, loadUserData, resetTimer, sessionDurations]);

  // Handle timer completion
  useEffect(() => {
    if (timerState === 'completed') {
      completeSession();
    }
  }, [timerState, completeSession]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  // Create subject
  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.name.trim()) return;

    try {
      setIsLoading(true);
      const subjectInput: CreateSubjectInput = {
        ...newSubject,
        user_id: userId
      };
      
      const createdSubject = await trpc.createSubject.mutate(subjectInput);
      setSubjects((prev: Subject[]) => [...prev, createdSubject]);
      setNewSubject({ name: '', color: '#FF6B6B' });
    } catch (error) {
      console.error('Failed to create subject:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Create study group
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroup.name.trim()) return;

    try {
      setIsLoading(true);
      const groupInput: CreateStudyGroupInput = {
        ...newGroup,
        description: newGroup.description || null,
        owner_id: userId
      };
      
      const createdGroup = await trpc.createStudyGroup.mutate(groupInput);
      setGroups((prev: StudyGroup[]) => [...prev, createdGroup]);
      setNewGroup({ name: '', description: '', max_members: 10, is_public: true });
    } catch (error) {
      console.error('Failed to create group:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Join study group
  const handleJoinGroup = async () => {
    if (!joinGroupCode.trim()) return;

    try {
      setIsLoading(true);
      const joinInput: JoinGroupInput = {
        user_id: userId,
        invite_code: joinGroupCode
      };
      
      await trpc.joinStudyGroup.mutate(joinInput);
      await loadUserData(); // Reload to get updated groups
      setJoinGroupCode('');
    } catch (error) {
      console.error('Failed to join group:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Format time display
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Get progress percentage
  const getProgress = () => {
    const totalTime = sessionDurations[sessionType];
    return ((totalTime - timeLeft) / totalTime) * 100;
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-cyan-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your study space...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-cyan-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <h1 className="text-2xl font-bold text-indigo-600">📚 StudyFlow</h1>
              <Badge variant="secondary" className="bg-green-100 text-green-800">
                🔥 {user.current_streak} day streak
              </Badge>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm text-gray-600">Total Points</p>
                <p className="font-bold text-indigo-600">⭐ {user.total_points}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-600">Study Time</p>
                <p className="font-bold text-indigo-600">⏱️ {Math.floor(user.total_study_minutes / 60)}h {user.total_study_minutes % 60}m</p>
              </div>
              <Avatar>
                <AvatarFallback className="bg-indigo-100 text-indigo-600">
                  {user.username.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-5 mb-8">
            <TabsTrigger value="timer">🎯 Timer</TabsTrigger>
            <TabsTrigger value="subjects">📖 Subjects</TabsTrigger>
            <TabsTrigger value="groups">👥 Groups</TabsTrigger>
            <TabsTrigger value="achievements">🏆 Achievements</TabsTrigger>
            <TabsTrigger value="shop">🛍️ Shop</TabsTrigger>
          </TabsList>

          {/* Timer Tab */}
          <TabsContent value="timer" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Main Timer */}
              <div className="lg:col-span-2">
                <Card className="text-center">
                  <CardHeader>
                    <CardTitle className="text-2xl">
                      {sessionType === 'focus' ? '🎯 Focus Session' : 
                       sessionType === 'short_break' ? '☕ Short Break' : 
                       '🌟 Long Break'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="text-8xl font-mono font-bold text-indigo-600 tracking-wider">
                      {formatTime(timeLeft)}
                    </div>
                    
                    <Progress value={getProgress()} className="h-3" />
                    
                    <div className="flex justify-center space-x-4">
                      {timerState === 'idle' && (
                        <Button 
                          onClick={startTimer} 
                          size="lg" 
                          className="px-8"
                          disabled={isLoading}
                        >
                          {isLoading ? 'Starting...' : '▶️ Start'}
                        </Button>
                      )}
                      
                      {timerState === 'running' && (
                        <Button onClick={pauseTimer} size="lg" variant="outline" className="px-8">
                          ⏸️ Pause
                        </Button>
                      )}
                      
                      {timerState === 'paused' && (
                        <>
                          <Button onClick={startTimer} size="lg" className="px-8">
                            ▶️ Resume
                          </Button>
                          <Button onClick={resetTimer} size="lg" variant="outline" className="px-8">
                            🔄 Reset
                          </Button>
                        </>
                      )}
                      
                      {timerState !== 'idle' && (
                        <Button onClick={completeSession} size="lg" variant="destructive" className="px-8">
                          ✅ Complete
                        </Button>
                      )}
                    </div>

                    {/* Session Type Selector */}
                    <div className="flex justify-center space-x-2">
                      {(['focus', 'short_break', 'long_break'] as SessionType[]).map((type) => (
                        <Button
                          key={type}
                          variant={sessionType === type ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => {
                            if (timerState === 'idle') {
                              setSessionType(type);
                              setTimeLeft(sessionDurations[type]);
                            }
                          }}
                          disabled={timerState !== 'idle'}
                        >
                          {type === 'focus' ? '🎯 Focus (25m)' :
                           type === 'short_break' ? '☕ Short (5m)' :
                           '🌟 Long (15m)'}
                        </Button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Session Controls */}
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Session Settings</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-2 block">
                        Subject (Optional)
                      </label>
                      <Select 
                        value={selectedSubject?.toString() || 'none'} 
                        onValueChange={(value) => setSelectedSubject(value === 'none' ? null : Number(value))}
                        disabled={timerState !== 'idle'}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Choose subject" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No subject</SelectItem>
                          {subjects.map((subject: Subject) => (
                            <SelectItem key={subject.id} value={subject.id.toString()}>
                              <div className="flex items-center space-x-2">
                                <div 
                                  className="w-3 h-3 rounded-full" 
                                  style={{ backgroundColor: subject.color }}
                                />
                                <span>{subject.name}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-2 block">
                        Session Notes
                      </label>
                      <Input
                        placeholder="What will you study?"
                        value={sessionNotes}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSessionNotes(e.target.value)}
                        disabled={timerState !== 'idle'}
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Recent Sessions */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Recent Sessions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {sessions.slice(0, 3).map((session: StudySession) => (
                        <div key={session.id} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div>
                            <p className="font-medium text-sm">
                              {session.session_type === 'focus' ? '🎯' : 
                               session.session_type === 'short_break' ? '☕' : '🌟'} 
                              {session.duration_minutes}m
                            </p>
                            <p className="text-xs text-gray-600">
                              {session.started_at.toLocaleDateString()}
                            </p>
                          </div>
                          <Badge variant="secondary">+{session.points_earned} pts</Badge>
                        </div>
                      ))}
                      {sessions.length === 0 && (
                        <p className="text-gray-500 text-sm text-center py-4">
                          No sessions yet. Start your first one! 🚀
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Subjects Tab */}
          <TabsContent value="subjects" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <Card>
                  <CardHeader>
                    <CardTitle>📖 Your Subjects</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {subjects.map((subject: Subject) => (
                        <div key={subject.id} className="p-4 border rounded-lg hover:shadow-md transition-shadow">
                          <div className="flex items-center space-x-3 mb-3">
                            <div 
                              className="w-4 h-4 rounded-full" 
                              style={{ backgroundColor: subject.color }}
                            />
                            <h3 className="font-semibold">{subject.name}</h3>
                          </div>
                          <div className="space-y-1 text-sm text-gray-600">
                            <p>⏱️ {Math.floor(subject.total_minutes / 60)}h {subject.total_minutes % 60}m total</p>
                            <p>📊 {subject.session_count} sessions</p>
                            <p>📅 Created {subject.created_at.toLocaleDateString()}</p>
                          </div>
                        </div>
                      ))}
                      
                      {subjects.length === 0 && (
                        <div className="col-span-2 text-center py-8 text-gray-500">
                          <p className="mb-2">📚 No subjects yet!</p>
                          <p className="text-sm">Create your first subject to get started.</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Create New Subject</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleCreateSubject} className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700 mb-2 block">
                          Subject Name
                        </label>
                        <Input
                          placeholder="e.g., Mathematics"
                          value={newSubject.name}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            setNewSubject((prev) => ({ ...prev, name: e.target.value }))
                          }
                          required
                        />
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-gray-700 mb-2 block">
                          Color
                        </label>
                        <div className="flex space-x-2">
                          {['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FECA57', '#FF9FF3', '#54A0FF'].map((color) => (
                            <button
                              key={color}
                              type="button"
                              className={`w-8 h-8 rounded-full border-2 ${
                                newSubject.color === color ? 'border-gray-800' : 'border-gray-300'
                              }`}
                              style={{ backgroundColor: color }}
                              onClick={() => setNewSubject((prev) => ({ ...prev, color }))}
                            />
                          ))}
                        </div>
                      </div>
                      
                      <Button type="submit" className="w-full" disabled={isLoading}>
                        {isLoading ? 'Creating...' : '➕ Create Subject'}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Groups Tab */}
          <TabsContent value="groups" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Card>
                  <CardHeader>
                    <CardTitle>👥 Your Study Groups</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {groups.map((group: StudyGroup) => (
                        <div key={group.id} className="p-4 border rounded-lg">
                          <div className="flex justify-between items-start mb-2">
                            <h3 className="font-semibold">{group.name}</h3>
                            <Badge variant={group.is_public ? 'default' : 'secondary'}>
                              {group.is_public ? '🌍 Public' : '🔒 Private'}
                            </Badge>
                          </div>
                          {group.description && (
                            <p className="text-sm text-gray-600 mb-2">{group.description}</p>
                          )}
                          <div className="text-xs text-gray-500 space-y-1">
                            <p>👤 Max {group.max_members} members</p>
                            <p>🔑 Code: {group.invite_code}</p>
                            <p>📅 Created {group.created_at.toLocaleDateString()}</p>
                          </div>
                        </div>
                      ))}
                      
                      {groups.length === 0 && (
                        <div className="text-center py-8 text-gray-500">
                          <p className="mb-2">👥 No groups yet!</p>
                          <p className="text-sm">Create or join a study group to collaborate with others.</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-4">
                {/* Create Group */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Create Study Group</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleCreateGroup} className="space-y-4">
                      <Input
                        placeholder="Group name"
                        value={newGroup.name}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setNewGroup((prev) => ({ ...prev, name: e.target.value }))
                        }
                        required
                      />
                      
                      <Input
                        placeholder="Description (optional)"
                        value={newGroup.description || ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setNewGroup((prev) => ({ ...prev, description: e.target.value || '' }))
                        }
                      />
                      
                      <div className="flex space-x-2">
                        <Input
                          type="number"
                          placeholder="Max members"
                          value={newGroup.max_members}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            setNewGroup((prev) => ({ ...prev, max_members: parseInt(e.target.value) || 10 }))
                          }
                          min="2"
                          max="50"
                        />
                        
                        <Select 
                          value={newGroup.is_public ? 'public' : 'private'} 
                          onValueChange={(value) => 
                            setNewGroup((prev) => ({ ...prev, is_public: value === 'public' }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="public">🌍 Public</SelectItem>
                            <SelectItem value="private">🔒 Private</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <Button type="submit" className="w-full" disabled={isLoading}>
                        {isLoading ? 'Creating...' : '➕ Create Group'}
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                {/* Join Group */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Join Study Group</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <Input
                        placeholder="Enter invite code"
                        value={joinGroupCode}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setJoinGroupCode(e.target.value)}
                      />
                      
                      <Button 
                        onClick={handleJoinGroup} 
                        className="w-full" 
                        disabled={isLoading || !joinGroupCode.trim()}
                      >
                        {isLoading ? 'Joining...' : '🚪 Join Group'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Achievements Tab */}
          <TabsContent value="achievements" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {achievements.map((achievement: Achievement) => {
                const userAchievement = userAchievements.find((ua: UserAchievement) => ua.achievement_id === achievement.id);
                const isEarned = !!userAchievement;
                
                return (
                  <Card key={achievement.id} className={`${isEarned ? 'bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-200' : 'opacity-60'}`}>
                    <CardContent className="p-6 text-center">
                      <div className="text-4xl mb-3">{achievement.icon}</div>
                      <h3 className="font-bold mb-2">{achievement.name}</h3>
                      <p className="text-sm text-gray-600 mb-3">{achievement.description}</p>
                      
                      <div className="space-y-2">
                        <Badge 
                          variant={achievement.rarity === 'legendary' ? 'default' : 'secondary'}
                          className={
                            achievement.rarity === 'legendary' ? 'bg-purple-100 text-purple-800' :
                            achievement.rarity === 'epic' ? 'bg-blue-100 text-blue-800' :
                            achievement.rarity === 'rare' ? 'bg-green-100 text-green-800' :
                            'bg-gray-100 text-gray-800'
                          }
                        >
                          {achievement.rarity.toUpperCase()}
                        </Badge>
                        
                        <p className="text-xs text-gray-500">
                          ⭐ {achievement.points_reward} points
                        </p>
                        
                        {isEarned && userAchievement && (
                          <p className="text-xs text-green-600 font-medium">
                            ✅ Earned {userAchievement.earned_at.toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              
              {achievements.length === 0 && (
                <div className="col-span-full text-center py-12 text-gray-500">
                  <p className="mb-2">🏆 No achievements available yet!</p>
                  <p className="text-sm">Keep studying to unlock achievements.</p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Shop Tab */}
          <TabsContent value="shop" className="space-y-6">
            <div className="mb-6 text-center">
              <h2 className="text-2xl font-bold mb-2">🛍️ Study Shop</h2>
              <p className="text-gray-600">Spend your hard-earned points on cool items!</p>
              <Badge variant="outline" className="mt-2 text-lg px-4 py-2">
                ⭐ {user.total_points} points available
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {shopItems.map((item: ShopItem) => (
                <Card key={item.id} className={`${!item.is_available ? 'opacity-50' : ''}`}>
                  <CardContent className="p-6 text-center">
                    <div className="text-4xl mb-4">
                      {item.category === 'avatar' ? '👤' :
                       item.category === 'theme' ? '🎨' :
                       item.category === 'boost' ? '⚡' : '✨'}
                    </div>
                    
                    <h3 className="font-bold mb-2">{item.name}</h3>
                    <p className="text-sm text-gray-600 mb-4">{item.description}</p>
                    
                    <div className="space-y-3">
                      <Badge 
                        variant={item.rarity === 'legendary' ? 'default' : 'secondary'}
                        className={
                          item.rarity === 'legendary' ? 'bg-purple-100 text-purple-800' :
                          item.rarity === 'epic' ? 'bg-blue-100 text-blue-800' :
                          item.rarity === 'rare' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800'
                        }
                      >
                        {item.rarity.toUpperCase()}
                      </Badge>
                      
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-lg">⭐ {item.price}</span>
                        <Button 
                          size="sm" 
                          disabled={!item.is_available || user.total_points < item.price}
                          onClick={async () => {
                            try {
                              await trpc.purchaseShopItem.mutate({
                                user_id: userId,
                                item_id: item.id
                              });
                              await loadUserData();
                            } catch (error) {
                              console.error('Failed to purchase item:', error);
                            }
                          }}
                        >
                          {user.total_points >= item.price ? '🛒 Buy' : '💸 Not enough'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              
              {shopItems.length === 0 && (
                <div className="col-span-full text-center py-12 text-gray-500">
                  <p className="mb-2">🛍️ Shop coming soon!</p>
                  <p className="text-sm">Keep earning points for when items arrive.</p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

export default App;
