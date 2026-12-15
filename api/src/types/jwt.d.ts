import '@fastify/jwt';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      sub: string;
      role: 'DRIVER' | 'ADMIN';
    };
    user: {
      sub: string;
      role: 'DRIVER' | 'ADMIN';
    };
  }
}
