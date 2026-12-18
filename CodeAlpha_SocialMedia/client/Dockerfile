FROM node:20-alpine AS build
WORKDIR /src/CodeAlpha_SocialMedia/client
COPY CodeAlpha_SocialMedia/client/package.json CodeAlpha_SocialMedia/client/package-lock.json ./
RUN npm install
COPY shared /src/shared
COPY CodeAlpha_SocialMedia/client /src/CodeAlpha_SocialMedia/client
RUN npm run build

FROM nginx:alpine
COPY --from=build /src/CodeAlpha_SocialMedia/client/dist /usr/share/nginx/html
COPY CodeAlpha_SocialMedia/client/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
