import { CircleOverlay } from './components/CircleOverlay';
import { DynamicIsland } from './components/DynamicIsland';
import { OnboardingWindow } from './components/OnboardingWindow';
export function App() {
  const windowRole = new URLSearchParams(window.location.search).get('window');
  if (windowRole === 'overlay') {
    return <CircleOverlay />;
  }
  if (windowRole === 'onboarding') {
    return <OnboardingWindow />;
  }
  const handleMouseEnter = () => {
    window.electronAPI?.setIgnoreMouse(false);
  };
  const handleMouseLeave = () => {
    window.electronAPI?.setIgnoreMouse(true);
  };
  return (<div className="w-screen h-screen bg-transparent flex justify-center items-start pointer-events-none">
    <DynamicIsland onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave} />
  </div>);
}
export default App;
