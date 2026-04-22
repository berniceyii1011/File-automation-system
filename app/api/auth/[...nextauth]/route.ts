import NextAuth from "next-auth"
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id"

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AZURE_CLIENT_ID!,
      clientSecret: process.env.AZURE_CLIENT_SECRET!,
      tenantId: process.env.AZURE_TENANT_ID ?? 'common',
      authorization: {
        params: {
          // Request Files.ReadWrite so we can read and modify OneDrive
          scope: 'openid profile email offline_access Files.ReadWrite',
        },
      },
    }),
  ],
  callbacks: {
    // Persist the OAuth access token in the JWT
    async jwt({ token, account }) {
      if (account) {
        token.accessToken = account.access_token
      }
      return token
    },
    // Expose the access token on the session object
    async session({ session, token }) {
      session.accessToken = token.accessToken as string
      return session
    },
  },
})

export const { GET, POST } = handlers