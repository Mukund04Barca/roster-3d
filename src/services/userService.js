import { db } from "../firebase";
import { doc, setDoc, getDoc, collection, getDocs, updateDoc, deleteDoc } from "firebase/firestore";

// Collection ref
const usersRef = collection(db, "users");

// Create or Update a user profile
export async function upsertUserProfile(uid, data) {
    // data: { email, displayName, role, team, designation }
    await setDoc(doc(db, "users", uid), data, { merge: true });
}

export async function getUserProfile(uid) {
    const d = await getDoc(doc(db, "users", uid));
    return d.exists() ? d.data() : null;
}

export async function getAllUsers() {
    const snapshot = await getDocs(usersRef);
    return snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() }));
}

export async function deleteUserProfile(uid) {
    const userRef = doc(db, "users", uid);
    await deleteDoc(userRef);
}
