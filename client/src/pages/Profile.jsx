import React, { useEffect, useState } from "react";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Profile() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isEditing, setIsEditing] = useState(false);
    const [showPasswordForm, setShowPasswordForm] = useState(false);

    const [passwordData, setPasswordData] = useState({
        currentPassword: "",
        newPassword: "",
    });

    const [formData, setFormData] = useState({
        name: "",
        email: "",
    });

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const token = localStorage.getItem("token");

                const response = await axios.get(
                    `${API_URL}/api/auth/profile`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                setUser(response.data.user);
                setFormData({
                    name: response.data.user.name,
                    email: response.data.user.email,
                });
            } catch (err) {
                console.error("Profile Error:", err);
                setError(
                    err.response?.data?.message || "Unable to load profile"
                );
            } finally {
                setLoading(false);
            }
        };

        fetchProfile();
    }, []);

    const handleUpdateProfile = async (e) => {
        e.preventDefault();

        try {
            const token = localStorage.getItem("token");

            const response = await axios.put(
                `${API_URL}/api/auth/profile`,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setUser(response.data.user);
            setFormData({
                name: response.data.user.name,
                email: response.data.user.email,
            });

            setIsEditing(false);

            alert("Profile updated successfully!");
        } catch (err) {
            console.error("Update Profile Error:", err);

            alert(
                err.response?.data?.message || "Profile update failed"
            );
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();

        try {
            const token = localStorage.getItem("token");

            const response = await axios.put(
                `${API_URL}/api/auth/change-password`,
                passwordData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            alert(response.data.message || "Password changed successfully!");

            setPasswordData({
                currentPassword: "",
                newPassword: "",
            });

            setShowPasswordForm(false);

        } catch (err) {
            alert(
                err.response?.data?.message || "Password change failed"
            );
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
                <p className="text-indigo-400 text-xl">
                    Loading Profile...
                </p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-slate-950 text-red-400 flex items-center justify-center">
                {error}
            </div>
        );
    }

    if (!user) return null;

    return (
        <div className="min-h-screen bg-slate-950 text-white p-6">
            <div className="max-w-4xl mx-auto">
                <h1 className="text-3xl font-bold text-indigo-400">
                    My Profile
                </h1>

                <p className="mt-3 text-slate-400">
                    Manage your personal information and account settings.
                </p>
                {/* Profile Information Card */}
                <div className="mt-8 bg-slate-900 border border-slate-800 rounded-2xl p-8">
                    <button
                        onClick={() => setIsEditing(true)}
                        className="mb-6 px-5 py-2 bg-indigo-600 rounded-lg text-white font-semibold hover:bg-indigo-700 transition"
                    >
                        Edit Profile
                    </button>

                    <div className="flex items-center gap-5 mb-8">
                        <div className="w-20 h-20 rounded-full bg-indigo-600 flex items-center justify-center text-3xl font-bold">
                            {user.name?.charAt(0).toUpperCase()}
                        </div>

                        <div>
                            <h2 className="text-2xl font-bold">
                                {user.name}
                            </h2>

                            <p className="text-slate-400">
                                {user.email}
                            </p>
                        </div>
                    </div>

                    <div className="space-y-5">
                        <div>
                            <label className="text-slate-400 text-sm">
                                Full Name
                            </label>
                            <p className="mt-2 text-white font-medium">
                                {user.name}
                            </p>
                        </div>

                        <div>
                            <label className="text-slate-400 text-sm">
                                Email Address
                            </label>
                            <p className="mt-2 text-white font-medium">
                                {user.email}
                            </p>
                        </div>
                    </div>
                    {isEditing && (
                        <form onSubmit={handleUpdateProfile} className="mt-6 space-y-5">

                            <div>
                                <label className="text-slate-400 text-sm">
                                    Full Name
                                </label>

                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) =>
                                        setFormData({ ...formData, name: e.target.value })
                                    }
                                    className="w-full mt-2 p-3 bg-slate-800 border border-slate-700 rounded-lg text-white"
                                    required
                                />
                            </div>

                            <div>
                                <label className="text-slate-400 text-sm">
                                    Email Address
                                </label>

                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) =>
                                        setFormData({ ...formData, email: e.target.value })
                                    }
                                    className="w-full mt-2 p-3 bg-slate-800 border border-slate-700 rounded-lg text-white"
                                    required
                                />
                            </div>

                            <div className="flex gap-3">
                                <button
                                    type="submit"
                                    className="px-5 py-2 bg-green-600 rounded-lg text-white hover:bg-green-700"
                                >
                                    Save Changes
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsEditing(false);
                                        setFormData({
                                            name: user.name,
                                            email: user.email,
                                        });
                                    }}
                                    className="px-5 py-2 bg-slate-700 rounded-lg text-white"
                                >
                                    Cancel
                                </button>
                            </div>

                        </form>
                    )}
                </div>

                {/* Change Password Card */}
                <div className="mt-6 bg-slate-900 border border-slate-800 rounded-2xl p-8">

                    <h2 className="text-xl font-bold text-indigo-400">
                        Change Password
                    </h2>

                    <p className="mt-2 text-sm text-slate-400">
                        Update your account password securely.
                    </p>

                    <button
                        onClick={() => setShowPasswordForm(!showPasswordForm)}
                        className="mt-5 px-5 py-2 bg-indigo-600 rounded-lg text-white hover:bg-indigo-700"
                    >
                        {showPasswordForm ? "Cancel" : "Change Password"}
                    </button>

                    {showPasswordForm && (
                        <form
                            onSubmit={handleChangePassword}
                            className="mt-6 space-y-5"
                        >
                            <div>
                                <label className="text-sm text-slate-400">
                                    Current Password
                                </label>
                                <input
                                    type="password"
                                    value={passwordData.currentPassword}
                                    onChange={(e) =>
                                        setPasswordData({
                                            ...passwordData,
                                            currentPassword: e.target.value,
                                        })
                                    }
                                    className="w-full mt-2 p-3 bg-slate-800 border border-slate-700 rounded-lg text-white"
                                    required
                                />
                            </div>

                            <div>
                                <label className="text-sm text-slate-400">
                                    New Password
                                </label>
                                <input
                                    type="password"
                                    value={passwordData.newPassword}
                                    onChange={(e) =>
                                        setPasswordData({
                                            ...passwordData,
                                            newPassword: e.target.value,
                                        })
                                    }
                                    className="w-full mt-2 p-3 bg-slate-800 border border-slate-700 rounded-lg text-white"
                                    required
                                    minLength={8}
                                />
                            </div>

                            <button
                                type="submit"
                                className="px-5 py-2 bg-green-600 rounded-lg text-white hover:bg-green-700"
                            >
                                Update Password
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}

export default Profile;