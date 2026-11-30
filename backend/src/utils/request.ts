import { Request } from "express";
import { AuditContext } from "./auditLogger";

export const extractAuditContext = (req: Request): AuditContext => {
  const forwardedFor = req.headers['x-forwarded-for'];
  const realIp = req.headers['x-real-ip'];
  
  let ip_address = '';
  if (typeof forwardedFor === 'string') {
    ip_address = forwardedFor.split(',')[0].trim();
  } else if (Array.isArray(forwardedFor) && forwardedFor.length > 0) {
    ip_address = forwardedFor[0].trim();
  } else if (typeof realIp === 'string') {
    ip_address = realIp.trim();
  } else {
    ip_address = req.ip || req.socket.remoteAddress || '';
  }

  // Chuẩn hoá IPv6 loopback thành IPv4 loopback để dễ nhìn
  if (ip_address === '::1' || ip_address === '::ffff:127.0.0.1') {
    ip_address = '127.0.0.1';
  }

  return {
    actor: (req as any).user ? {
      _id: (req as any).user._id,
      name: (req as any).user.name
    } : undefined,
    ip_address,
    user_agent: req.headers['user-agent']
  };
};
