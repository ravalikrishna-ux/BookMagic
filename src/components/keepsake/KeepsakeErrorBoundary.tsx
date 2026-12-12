"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface KeepsakeErrorBoundaryProps {
  children: React.ReactNode;
  onReset?: () => void;
}

interface KeepsakeErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class KeepsakeErrorBoundary extends React.Component<
  KeepsakeErrorBoundaryProps,
  KeepsakeErrorBoundaryState
> {
  constructor(props: KeepsakeErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): KeepsakeErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "An unexpected error occurred.",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[BookMagic KeepsakeErrorBoundary]", error, info);
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: "" });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="ks-step ks-assembly-step">
          <div className="ks-assembly-card" style={{ maxWidth: 520 }}>
            <div className="ks-assembly-icon">
              <AlertTriangle size={34} />
            </div>
            <h2>We hit a snag, but your photos are safe</h2>
            <p className="ks-muted">
              {this.state.message ||
                "Something interrupted the book studio. Your saved draft and photos are still stored locally."}
            </p>
            <div
              style={{
                display: "flex",
                gap: 10,
                justifyContent: "center",
                marginTop: 18,
              }}
            >
              <button
                type="button"
                className="ks-btn ks-btn-primary"
                onClick={this.handleRecover}
              >
                <RotateCcw size={15} /> Return to Studio
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
