import React from 'react';

export function Container({ children, className = "" }) {
  return (
    <div className={`shell ${className}`}>
      {children}
    </div>
  );
}

export default Container; 