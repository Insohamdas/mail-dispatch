import React from 'react';
import { Badge } from '../ui/badge';
import { EmailStatus } from '../../types';
import { Clock, AlertTriangle, Send, CheckCircle, XCircle } from 'lucide-react';

export interface StatusBadgeProps {
  status: EmailStatus;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  switch (status) {
    case 'SCHEDULED':
      return (
        <Badge variant="info" className="gap-1">
          <Clock className="h-3 w-3" />
          <span>SCHEDULED</span>
        </Badge>
      );
    case 'RATE_LIMITED':
      return (
        <Badge variant="warning" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          <span>RATE LIMITED</span>
        </Badge>
      );
    case 'SENDING':
      return (
        <Badge variant="info" className="gap-1 animate-pulse">
          <Send className="h-3 w-3" />
          <span>SENDING</span>
        </Badge>
      );
    case 'SENT':
      return (
        <Badge variant="success" className="gap-1">
          <CheckCircle className="h-3 w-3" />
          <span>SENT</span>
        </Badge>
      );
    case 'FAILED':
      return (
        <Badge variant="error" className="gap-1">
          <XCircle className="h-3 w-3" />
          <span>FAILED</span>
        </Badge>
      );
    default:
      return <Badge>{status}</Badge>;
  }
};

