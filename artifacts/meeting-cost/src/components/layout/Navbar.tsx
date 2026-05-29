import { Link, useLocation } from "wouter";
import { useTheme } from "../../hooks/use-theme";
import { Button } from "../ui/button";
import { Moon, Sun, Calculator, History, Clock } from "lucide-react";

export default function Navbar() {
  const [location] = useLocation();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="border-b border-border bg-card">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg text-primary tracking-tight">
            <Clock className="w-5 h-5 text-accent" />
            <span>TimeIsMoney</span>
          </Link>
          
          <nav className="hidden md:flex items-center gap-1">
            <Link href="/">
              <Button variant={location === "/" ? "secondary" : "ghost"} size="sm" className="gap-2">
                <Calculator className="w-4 h-4" />
                Calculator
              </Button>
            </Link>
            <Link href="/history">
              <Button variant={location.startsWith("/history") ? "secondary" : "ghost"} size="sm" className="gap-2">
                <History className="w-4 h-4" />
                History
              </Button>
            </Link>
          </nav>
        </div>
        
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={toggleTheme} data-testid="button-theme-toggle">
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    </header>
  );
}
