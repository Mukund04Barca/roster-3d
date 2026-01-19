import React, { createContext, useContext, useEffect, useState } from "react";
import { auth, db } from "../firebase";
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, updatePassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

const AuthContext = createContext();

export function useAuth() {
    return useContext(AuthContext);
}

export function AuthProvider({ children }) {
    const [currentUser, setCurrentUser] = useState(null);
    const [userProfile, setUserProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            setCurrentUser(user);
            if (user) {
                // Fetch extra profile data (role, team, etc.)
                try {
                    const docRef = doc(db, "users", user.uid);
                    const profileDoc = await getDoc(docRef); // Use docRef here
                    if (profileDoc.exists()) {
                        let data = profileDoc.data();

                        // 👑 FORCE ADMIN for specific email
                        if (user.email === "mukundrock16@gmail.com") {
                            data.role = "admin";
                        }

                        // Robustness: modify role to be trimmed just in case
                        if (data.role && typeof data.role === 'string') {
                            data.role = data.role.trim();
                        }
                        setUserProfile({ uid: user.uid, ...data });
                    } else {
                        console.log("No such user profile!");
                        // Fallback or handle missing profile
                        setUserProfile({ uid: user.uid, role: "user", team: "unknown" });
                    }
                } catch (error) {
                    console.error("Error fetching user profile:", error);
                }
            } else {
                setUserProfile(null);
            }
            setLoading(false);
        });

        return unsubscribe;
    }, []);

    const value = {
        currentUser,
        userProfile,
        login: (email, password) => signInWithEmailAndPassword(auth, email, password),
        signup: (email, password) => createUserWithEmailAndPassword(auth, email, password),
        logout: () => signOut(auth),
        updateUserPassword: (newPassword) => updatePassword(auth.currentUser, newPassword),
        isAdmin: userProfile?.role === "admin",
        isManager: ["admin", "manager"].includes(userProfile?.role)
    };

    return (
        <AuthContext.Provider value={value}>
            {!loading && children}
        </AuthContext.Provider>
    );
}
