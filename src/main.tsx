import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/podkova'
import '@fontsource/alegreya/cyrillic-600.css'
import '@fontsource/alegreya/latin-600.css'
import '@fontsource/alegreya/cyrillic-700.css'
import '@fontsource/alegreya/latin-700.css'
import { App } from './App'
import './styles.css'
import './editions.css'

createRoot(document.getElementById('root')!).render(<App />)

import './player.css'
import './theme.css'
import './dwarven.css'
