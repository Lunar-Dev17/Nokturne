import { CircleOverlay } from './components/CircleOverlay';
import { DynamicIsland } from './components/DynamicIsland';

export function App() {
  const windowRole = new URLSearchParams(window.location.search).get('window');

  if (windowRole === 'overlay') {
    return <CircleOverlay />;
  }

  const handleMouseEnter = () => {
    window.electronAPI?.setIgnoreMouse(false);
  };

  const handleMouseLeave = () => {
    window.electronAPI?.setIgnoreMouse(true);
  };

  return (
    <div className="w-screen h-screen bg-transparent flex justify-center items-start pointer-events-none">
      <DynamicIsland
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      />
    </div>
  );
}

export default App;
