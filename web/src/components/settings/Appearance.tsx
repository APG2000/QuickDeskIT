import { Card, CardContent, CardFooter, CardHeader } from '../ui/card'
import { useTheme } from '@/hooks/use-theme'
export default function Appearance() {
  const theme= useTheme()
  const handleDarkMode = () => {
    theme.setTheme("dark")
  }
  const handleLightMode = () => {
    theme.setTheme("light")
  }

  return (
    <div className="flex flex-col w-full h-full p-8">
      <h1 className="text-2xl  mb-8">Choose your preferred theme</h1>
      <div className="flex flex-row gap-8 justify-center items-start">
        <Card className="w-80 h-80 relative bg-white flex flex-col">
          {theme.theme === "light" && (
            <span className="absolute top-2 right-2 bg-green-500 text-white text-xs font-semibold px-4 py-2 rounded">Current active</span>
          )}
          <CardHeader className='mt-4'>
            <h2 className="text-xl font-semibold text-black">Light Theme</h2>
          </CardHeader>
          <CardContent className="flex-1">
            <p className='text-black'>Brighter look for well-lit environments.</p>
          </CardContent>
          <CardFooter className="min-h-14">
            {theme.theme !== "light" && (
              <button
                onClick={handleLightMode}
                className="px-4 py-2 bg-orange-400 text-white rounded hover:bg-orange-600 transition cursor-pointer"
              >
                Select
              </button>
            )}
          </CardFooter>
        </Card>
        <Card className="w-80 h-80 relative bg-black text-foreground flex flex-col">
          {theme.theme === "dark" && (
            <span className="absolute top-2 right-2 bg-green-500 text-foreground text-xs font-semibold px-2 py-1 rounded">Current active</span>
          )}
          <CardHeader className='mt-2'>
            <h2 className="text-xl font-semibold text-white">Dark Theme</h2>
          </CardHeader>
          <CardContent className="flex-1">
            <p className='text-white'>Dark look for comfortable viewing in low-light environments.</p>
          </CardContent>
          <CardFooter className="min-h-14">
            {theme.theme !== "dark" && (
              <button
                onClick={handleDarkMode}
                className="px-4 py-2 bg-orange-500 text-white rounded hover:bg-orange-700 transition cursor-pointer"
              >
                Select
              </button>
            )}
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
