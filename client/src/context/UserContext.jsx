import { createContext, useContext, useEffect, useRef, useState } from "react";
import api, { setUnauthorizedHandler } from '../api';

const UserContext = createContext();

export const UserProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [sessionExpired, setSessionExpired] = useState(false);
    const userRef = useRef(null);
    userRef.current = user;

    useEffect(() => {
        setUnauthorizedHandler(() => {
            if (userRef.current) setSessionExpired(true);
            setUser(null);
        });
        return () => setUnauthorizedHandler(null);
    }, []);

    useEffect(() => {
        let cancelled = false;

        const fetchUser = async () => {
            try {
                const response = await api.get(`/auth`);
                if (!cancelled) setUser(response.data?.user || null);
            } catch (error) {
                console.error("Error loading user:", error);
                if (!cancelled) setUser(null);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchUser();
        return () => { cancelled = true; };
    }, []);

    return (
        <UserContext.Provider value={{ user, setUser, loading, sessionExpired, setSessionExpired }}>
            {children}
        </UserContext.Provider>
    );
};

export const useUser = () => {
    return useContext(UserContext);
};
