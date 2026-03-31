import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Dashboard from "./pages/Dashboard";
import Vendedores from "./pages/Vendedores";
import Clientes from "./pages/Clientes";
import Produtos from "./pages/Produtos";

import Insights from "./pages/Insights";
import Importacao from "./pages/Importacao";
import Tarefas from "./pages/Tarefas";
import Chatbot from "./pages/Chatbot";
import DashboardLayout from "./components/DashboardLayout";

function Router() {
  return (
    <DashboardLayout>
      <Switch>
        <Route path={"/"} component={Dashboard} />
        <Route path={"/vendedores"} component={Vendedores} />
        <Route path={"/clientes"} component={Clientes} />
        <Route path={"/produtos"} component={Produtos} />
          <Route path={"/insights"} component={Insights} />
        <Route path={"/importacao"} component={Importacao} />
        <Route path={"/tarefas"} component={Tarefas} />
        <Route path={"/chatbot"} component={Chatbot} />
        <Route path={"/404"} component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </DashboardLayout>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
