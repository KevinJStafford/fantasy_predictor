import React, { Suspense, lazy, useEffect, useState } from "react";
import { Switch, Route, Redirect, useLocation } from "react-router-dom";

import Navbar from './Navbar';
import LandingGrid from "./LandingGrid";
import OfflineBanner from "./OfflineBanner";
import { getToken } from "../utils/auth";

const Signup = lazy(() => import('./Signup'));
const Login = lazy(() => import('./Login'));
const ForgotPassword = lazy(() => import('./ForgotPassword'));
const ResetPassword = lazy(() => import('./ResetPassword'));
const JoinLeagueLanding = lazy(() => import('./JoinLeagueLanding'));
const Members = lazy(() => import('./Members'));
const Leagues = lazy(() => import('./Leagues'));
const Profile = lazy(() => import('./Profile'));
const BracketHub = lazy(() => import('./brackets/BracketHub'));
const BracketBuilder = lazy(() => import('./brackets/BracketBuilder'));
const LineupPitch = lazy(() => import('./LineupPitch'));

function RouteFallback() {
  return (
    <div style={{ padding: 24, fontFamily: '"DM Sans", Helvetica, Arial, sans-serif' }}>
      Loading…
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function isStartingElevenHost() {
  const host = window.location.hostname;
  return (
    host === "startingeleven.playfantasypredictor.com" ||
    host === "startingeleven.localhost"
  );
}

function App() {
  // eslint-disable-next-line no-unused-vars
  const [user, setUser] = useState(null);
  
  useEffect(() => {
    // Backward compatibility for previously sent hash-based reset links.
    const hash = window.location.hash || "";
    if (hash.startsWith("#/reset-password")) {
      const query = hash.includes("?") ? hash.slice(hash.indexOf("?")) : "";
      window.location.replace(`/reset-password${query}`);
    }
  }, []);

  if (isStartingElevenHost()) {
    return (
      <main>
        <Suspense fallback={<RouteFallback />}>
          <LineupPitch />
        </Suspense>
      </main>
    );
  }

  return (
    <main>
      <ScrollToTop />
      <OfflineBanner />
      <Suspense fallback={<RouteFallback />}>
        <Switch>
          <Route exact path="/">
            {getToken() ? (
              <Redirect to="/leagues" />
            ) : (
              <>
                <Navbar />
                <LandingGrid />
              </>
            )}
          </Route>
          <Route exact path="/users">
            <Signup setUser={setUser} />
          </Route>
          <Route exact path="/login">
            <Login setUser={setUser} />
          </Route>
          <Route exact path="/forgot-password">
            <ForgotPassword />
          </Route>
          <Route exact path="/reset-password">
            <ResetPassword />
          </Route>
          <Route exact path="/join/:inviteCode">
            <JoinLeagueLanding />
          </Route>
          <Route exact path="/leagues">
            <Leagues />
          </Route>
          <Route exact path="/profile">
            <Profile />
          </Route>
          <Route exact path="/player">
            <Members />
          </Route>
          <Route exact path="/brackets">
            <BracketHub />
          </Route>
          <Route exact path="/brackets/:editionSlug">
            <BracketBuilder />
          </Route>
          <Route exact path="/results">
            <Navbar />
            <div style={{ padding: 24 }}>Results (coming soon)</div>
          </Route>
          <Route exact path="/lineup">
            <LineupPitch />
          </Route>
          {/* Fallback: avoid blank screen if path doesn't match */}
          <Route path="*">
            <Redirect to="/" />
          </Route>
        </Switch>
      </Suspense>
    </main>
  );
}

export default App;
