import React from 'react';
import { motion } from 'framer-motion';
import workspaceImage from '../assets/workspace.png';

export default function DeskScene() {
    return (
        <div className="w-full h-full flex items-center justify-center overflow-hidden bg-slate-900/50 rounded-xl relative">
            <motion.div
                className="w-full h-full"
                animate={{
                    rotateY: [-5, 5, -5],
                    rotateX: [-2, 2, -2],
                }}
                transition={{
                    duration: 8,
                    repeat: Infinity,
                    ease: "easeInOut"
                }}
                style={{
                    perspective: "1000px",
                    transformStyle: "preserve-3d"
                }}
            >
                <img
                    src={workspaceImage}
                    alt="Workspace"
                    className="w-full h-full object-cover opacity-90 hover:opacity-100 transition-opacity duration-500"
                />
            </motion.div>

            {/* Subtle overlay to blend with the dashboard */}
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-slate-950/40 to-transparent" />
        </div>
    );
}
