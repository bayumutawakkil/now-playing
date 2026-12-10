import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle, Info, X } from 'lucide-react';

export default function Toast({ message, type = 'info', onClose }) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (message) {
      setIsVisible(true);
      const timer = setTimeout(() => {
        setIsVisible(false);
        setTimeout(onClose, 300); // Wait for fade out animation
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [message, onClose]);

  if (!message) return null;

  const typeConfig = {
    success: {
      icon: <CheckCircle className="w-5 h-5 text-success" />,
      bg: 'bg-surface/95',
      border: 'border-success/35',
      text: 'text-text'
    },
    error: {
      icon: <AlertCircle className="w-5 h-5 text-danger" />,
      bg: 'bg-surface/95',
      border: 'border-danger/35',
      text: 'text-text'
    },
    warning: {
      icon: <AlertCircle className="w-5 h-5 text-warning" />,
      bg: 'bg-surface/95',
      border: 'border-warning/35',
      text: 'text-text'
    },
    info: {
      icon: <Info className="w-5 h-5 text-info" />,
      bg: 'bg-surface/95',
      border: 'border-info/35',
      text: 'text-text'
    }
  };

  const config = typeConfig[type] || typeConfig.info;

  return (
    <div className={`fixed bottom-6 right-6 z-[100] transition-all duration-300 transform ${isVisible ? 'translate-y-0 opacity-100 scale-100' : 'translate-y-8 opacity-0 scale-95'}`}>
      <div className={`flex items-center gap-3 px-5 py-4 rounded-2xl backdrop-blur-md border shadow-2xl ${config.bg} ${config.border}`}>
        {config.icon}
        <p className={`text-sm font-medium ${config.text} max-w-sm`}>{message}</p>
        <button 
          onClick={() => { setIsVisible(false); setTimeout(onClose, 300); }}
          className="ml-2 p-1 rounded-full hover:bg-white/10 transition-colors"
        >
          <X className={`w-4 h-4 ${config.text} opacity-70`} />
        </button>
      </div>
    </div>
  );
}
