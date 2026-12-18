FROM node:20-alpine AS build
WORKDIR /src/CodeAlpha_ProjectManagement/client
COPY CodeAlpha_ProjectManagement/client/package.json CodeAlpha_ProjectManagement/client/package-lock.json ./
RUN npm install
COPY shared /src/shared
COPY CodeAlpha_ProjectManagement/client /src/CodeAlpha_ProjectManagement/client
RUN npm run build

FROM nginx:alpine
COPY --from=build /src/CodeAlpha_ProjectManagement/client/dist /usr/share/nginx/html
COPY CodeAlpha_ProjectManagement/client/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
